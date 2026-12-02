/**
 * Replaces the phone screenshots of a game in App Store Connect and Google Play with the cards from
 * games/<slug>/store/screens/ (1.jpg, 2.jpg, ... in order). Uses the store keys and helpers of the
 * app-stores skill (~/.claude/skills/app-stores/lib.ts). Without --confirm it only prints the plan.
 *
 *   node tools/store/upload-screens.ts ios <app id|bundle> <locale> <APP_IPHONE_67=dir> [<APP_IPHONE_65=dir>] [--confirm]
 *   node tools/store/upload-screens.ts play <package> <language> <phoneScreenshots=dir> [--confirm]
 *
 * Careful: Google Play commits the listing at once, so for an app already in production this changes the page players
 * see; App Store changes go out with the next approved version. Both need the owner's OK.
 *
 * App Store deletes the old screenshots first (a set holds at most 10), so an upload that fails halfway leaves the set
 * incomplete: the script then exits with code 1, and running it again repairs the set.
 *
 * Example (Na Literę):
 *   node tools/store/upload-screens.ts ios com.mkdev.letters pl APP_IPHONE_67=games/letters/store/screens/ios-6.9 APP_IPHONE_65=games/letters/store/screens/ios-6.5
 *   node tools/store/upload-screens.ts play com.mkdev.letters pl-PL phoneScreenshots=games/letters/store/screens/android
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join } from "node:path";

const lib = await import(join(homedir(), ".claude/skills/app-stores/lib.ts"));
const { asc, ascApp, play, playEdit, sleep } = lib;

const argv = process.argv.slice(2);
const confirm = argv.includes("--confirm");
const [store, app, locale, ...rest] = argv.filter((a) => a !== "--confirm");
const IOS_TYPES = [
  "APP_IPHONE_67",
  "APP_IPHONE_65",
  "APP_IPHONE_61",
  "APP_IPHONE_55",
  "APP_IPAD_PRO_3GEN_129",
  "APP_IPAD_PRO_129",
];
const PLAY_TYPES = [
  "phoneScreenshots",
  "sevenInchScreenshots",
  "tenInchScreenshots",
];
if (
  !store ||
  !app ||
  !locale ||
  !rest.length ||
  rest.some((s) => !s.includes("="))
) {
  console.log(readFileSync(new URL(import.meta.url), "utf8").split("*/")[0]);
  process.exit(1);
}
const sets = rest.map((s) => {
  const [type = "", dir = ""] = s.split("=");
  if (!(store === "ios" ? IOS_TYPES : PLAY_TYPES).includes(type))
    throw new Error(`unknown screenshot type ${type} for ${store}`);
  const files = readdirSync(dir)
    .filter((f) => /^\d+\.(jpe?g|png)$/.test(f))
    .sort((a, b) => parseInt(a) - parseInt(b))
    .map((f) => join(dir, f));
  if (!files.length) throw new Error(`no numbered screenshots in ${dir}`);
  const numbers = files.map((f) => parseInt(basename(f)));
  if (new Set(numbers).size !== numbers.length)
    throw new Error(`two files with the same number in ${dir}`);
  return { type, files };
});
const mime = (f: string) => (f.endsWith(".png") ? "image/png" : "image/jpeg");

async function ios() {
  const a = await ascApp(app);
  const versions = await asc(
    "GET",
    `/v1/apps/${a.id}/appStoreVersions?filter[appStoreState]=PREPARE_FOR_SUBMISSION,DEVELOPER_REJECTED,REJECTED,METADATA_REJECTED&limit=5`,
  );
  const v = versions.data[0];
  if (!v) throw new Error("no editable App Store version");
  const locs = await asc(
    "GET",
    `/v1/appStoreVersions/${v.id}/appStoreVersionLocalizations`,
  );
  const loc = locs.data.find((l: any) => l.attributes.locale === locale);
  if (!loc)
    throw new Error(
      `no ${locale} localization in version ${v.attributes.versionString}`,
    );
  const existing = await asc(
    "GET",
    `/v1/appStoreVersionLocalizations/${loc.id}/appScreenshotSets?include=appScreenshots&limit=50`,
  );
  for (const s of sets) {
    let set = existing.data.find(
      (x: any) => x.attributes.screenshotDisplayType === s.type,
    );
    const old: string[] =
      set?.relationships?.appScreenshots?.data?.map((d: any) => d.id) ?? [];
    console.log(
      `${a.name} ${v.attributes.versionString} ${locale} ${s.type}: ${old.length} now -> ${s.files.length} (${s.files.map((f) => basename(f)).join(", ")})`,
    );
    if (!confirm) continue;
    if (!set) {
      set = (
        await asc("POST", "/v1/appScreenshotSets", {
          data: {
            type: "appScreenshotSets",
            attributes: { screenshotDisplayType: s.type },
            relationships: {
              appStoreVersionLocalization: {
                data: { type: "appStoreVersionLocalizations", id: loc.id },
              },
            },
          },
        })
      ).data;
    }
    for (const id of old) await asc("DELETE", `/v1/appScreenshots/${id}`);
    const ids: string[] = [];
    try {
      for (const f of s.files) {
        const bytes = readFileSync(f);
        const shot = (
          await asc("POST", "/v1/appScreenshots", {
            data: {
              type: "appScreenshots",
              attributes: { fileName: basename(f), fileSize: bytes.length },
              relationships: {
                appScreenshotSet: {
                  data: { type: "appScreenshotSets", id: set.id },
                },
              },
            },
          })
        ).data;
        for (const op of shot.attributes.uploadOperations) {
          const headers: Record<string, string> = {};
          for (const h of op.requestHeaders ?? []) headers[h.name] = h.value;
          const r = await fetch(op.url, {
            method: op.method,
            headers,
            body: new Uint8Array(
              bytes.subarray(op.offset, op.offset + op.length),
            ),
          });
          if (!r.ok)
            throw new Error(
              `upload ${basename(f)}: ${r.status} ${await r.text()}`,
            );
        }
        await asc("PATCH", `/v1/appScreenshots/${shot.id}`, {
          data: {
            type: "appScreenshots",
            id: shot.id,
            attributes: {
              uploaded: true,
              sourceFileChecksum: createHash("md5").update(bytes).digest("hex"),
            },
          },
        });
        ids.push(shot.id);
        console.log(`  ${basename(f)} uploaded`);
      }
    } catch (e) {
      console.error(
        `  ${s.type} is incomplete (${ids.length} of ${s.files.length} uploaded): run the command again. ${e}`,
      );
      process.exit(1);
    }
    await asc(
      "PATCH",
      `/v1/appScreenshotSets/${set.id}/relationships/appScreenshots`,
      { data: ids.map((id) => ({ type: "appScreenshots", id })) },
    );
    // Apple processes the images after the commit; report the final state (FAILED or still processing = exit code 1).
    let finished = false;
    for (let i = 0; i < 24; i++) {
      const st = await asc(
        "GET",
        `/v1/appScreenshotSets/${set.id}/appScreenshots?fields[appScreenshots]=assetDeliveryState,fileName`,
      );
      const states = st.data.map(
        (d: any) => d.attributes.assetDeliveryState?.state,
      );
      if (states.every((x: string) => x === "COMPLETE" || x === "FAILED")) {
        console.log(`  ${s.type}: ${states.join(", ")}`);
        const failed = st.data.filter(
          (d: any) => d.attributes.assetDeliveryState?.state === "FAILED",
        );
        for (const d of failed)
          console.error(
            `  FAILED ${d.attributes.fileName}: ${JSON.stringify(d.attributes.assetDeliveryState.errors)}`,
          );
        if (failed.length) process.exitCode = 1;
        finished = true;
        break;
      }
      await sleep(5000);
    }
    if (!finished) {
      console.error(
        `  ${s.type}: Apple has not finished processing after 2 minutes, check the set again`,
      );
      process.exitCode = 1;
    }
  }
}

async function android() {
  await playEdit(app, confirm, async (edit: string) => {
    for (const s of sets) {
      const now = await play(
        "GET",
        `${app}/edits/${edit}/listings/${locale}/${s.type}`,
      );
      console.log(
        `${app} ${locale} ${s.type}: ${now.images?.length ?? 0} now -> ${s.files.length} (${s.files.map((f) => basename(f)).join(", ")})`,
      );
      if (!confirm) continue;
      await play("DELETE", `${app}/edits/${edit}/listings/${locale}/${s.type}`);
      for (const f of s.files) {
        await play(
          "POST",
          `${app}/edits/${edit}/listings/${locale}/${s.type}`,
          undefined,
          { upload: readFileSync(f), contentType: mime(f) },
        );
        console.log(`  ${basename(f)} uploaded`);
      }
    }
  });
  if (!confirm) console.log("dry run: nothing changed (add --confirm)");
}

if (store === "ios") await ios();
else if (store === "play") await android();
else throw new Error(`unknown store ${store}`);
