#!/usr/bin/env bash
# Store screenshots of Na Literę: 7 scenes x sizes -> assets-raw/letters-store/shots/<size>-pl/<n>.png
# Needs the dev server (shot.ts). Then tools/store/letters-cards.sh builds the cards. SIZES / ONLY narrow the set.
set -u
cd "$(dirname "$0")/../.."
OUT=assets-raw/letters-store/shots
SEEN="eval:(async()=>{const st=await import('/src/state.ts');st.progress.intro=['school','daily','list','training','special'];st.progress.tutorialDone=true;st.progress.school={...st.progress.school,level:5,wins:1,streak:2,bestStreak:6,duels:30,won:21};})()"
# window.__type(col, words): picks the column, types each word (without the round letter) and waits for its stamp.
TYPE="eval:window.__type=async(col,words)=>{const s=__ff.game.scenes.current;for(const w of words){if(col!==null&&s.sheet)s.handle(s.sheet.select(col));for(const ch of w)s.onKey({kind:'char',ch});await new Promise(r=>setTimeout(r,850));}}"
# A month of the letter of the day with grades, a streak and today graded (dates relative to today).
MONTH="eval:(async()=>{const st=await import('/src/state.ts');const p=st.progress;const L='KMPSBTRDLGAWZCF';const g=[5,6,4,5,6,5,6,4,5,6,5,5,6,3,5,6,5,4,6,5,6,5,4,6,5,6,5,5,6,6];const t=new Date();for(let i=0;i<30;i++){const d=new Date(t.getFullYear(),t.getMonth(),t.getDate()-i);const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');p.days[k]={letter:L[i%L.length],categories:['country','city','name','animal'],score:300+i*5,max:400,answers:['','','',''],levels:[2,1,0,1],done:true,grade:g[i],lists:[{category:'city',words:[],score:400,done:true,startedAt:0,seconds:60},{category:'name',words:[],score:350,done:true,startedAt:0,seconds:60}],par:900};}p.streak={last:Object.keys(p.days).sort().pop(),count:30,best:30,freeDay:''};p.school={...p.school,level:4,wins:2,streak:3,bestStreak:7,duels:41,won:29};st.persist();})()"
for size in ${SIZES:-"ios-6.9:440x956@3" "ios-6.5:414x896@3" "ipad-13:1032x1376@2" "android:360x640@3"}; do
  name=${size%%:*}; dim=${size#*:}
  dir=$OUT/$name-pl; mkdir -p $dir
  run() {
    if [ -n "${ONLY:-}" ] && [ "$ONLY" != "$3" ]; then return; fi
    rm -rf .shots/store-tmp
    if node tools/playtest/shot.ts games/letters --gpu --size $dim --query "$1" --out .shots/store-tmp --steps "$2" >/dev/null 2>&1; then
      cp .shots/store-tmp/*.png $dir/$3.png 2>/dev/null
    else
      echo "FAIL $name $3"
    fi
  }
  # 1. The School mid-duel: many words in every column, stamps of every colour.
  run "scene=journal&fresh&letter=K&cats=country,city,name,animal&seed=4&special=0" "wait:600
$SEEN
eval:(async()=>{const {SchoolRoundScene}=await import('/src/scenes/school-round.ts');await __ff.game.scenes.go(new SchoolRoundScene(),{fade:0});})()
$TYPE
wait:4200
eval:__type(0,['anada','enia'])
eval:__type(1,['raków','atowice','oszalin'])
eval:__type(2,['atarzyna','rzysztof'])
eval:__type(3,['angur','oala','ot'])
wait:9000
shot:s" 1
  # 2. A won duel: the big score, every word with its points.
  run "scene=journal&fresh&letter=M&cats=country,city,name,animal&seed=6&special=0&time=30" "wait:600
$SEEN
eval:(async()=>{const {SchoolRoundScene}=await import('/src/scenes/school-round.ts');await __ff.game.scenes.go(new SchoolRoundScene(),{fade:0});})()
$TYPE
wait:4200
eval:__type(0,['eksyk','alta','ongolia'])
eval:__type(1,['adryt','ediolan'])
eval:__type(2,['arek','agdalena'])
eval:__type(3,['ałpa','ysz'])
wait:30000
shot:s" 2
  # 3. The menu: the letter of the day graded, a 30-day streak, the School class.
  run "scene=journal&fresh" "wait:600
$SEEN
$MONTH
eval:(async()=>{const {MenuScene}=await import('/src/scenes/menu.ts');await __ff.game.scenes.go(new MenuScene(),{fade:0});})()
wait:1500
shot:s" 3
  # 4. A special column: car brands.
  run "scene=journal&fresh&letter=M&cats=country,city,name,carbrand&seed=8" "wait:600
$SEEN
eval:(async()=>{const {SchoolRoundScene}=await import('/src/scenes/school-round.ts');await __ff.game.scenes.go(new SchoolRoundScene(),{fade:0});})()
$TYPE
wait:4200
eval:__type(3,['azda','ercedes','itsubishi'])
eval:__type(0,['eksyk'])
eval:__type(1,['oskwa','ediolan'])
eval:__type(2,['ichał'])
wait:9000
shot:s" 4
  # 5. The grade book of a month.
  run "scene=journal&fresh" "wait:600
$SEEN
$MONTH
eval:(async()=>{const {JournalScene}=await import('/src/scenes/journal.ts');await __ff.game.scenes.go(new JournalScene(),{fade:0});})()
wait:1200
eval:(()=>{const s=__ff.game.scenes.current;s.index=Math.max(0,s.months.length-2);s.show();})()
wait:600
shot:s" 5
  # 6. The month certificate with the red stripe.
  run "scene=journal&fresh" "wait:600
$SEEN
$MONTH
eval:(async()=>{const {JournalScene}=await import('/src/scenes/journal.ts');await __ff.game.scenes.go(new JournalScene(),{fade:0});})()
wait:1200
eval:(async()=>{const c=await import('/src/certificate.ts');const j=await import('/src/sim/journal.ts');const st=await import('/src/state.ts');const s=__ff.game.scenes.current;const t=new Date();const m=t.getMonth()===0?12:t.getMonth();const y=t.getMonth()===0?t.getFullYear()-1:t.getFullYear();const card=c.certificateCard(j.monthSheet(st.progress,y,m,st.today()),__ff.game.pixelRatio,st.today());const v=__ff.game.view;const k=Math.min((v.width-40)/720,(v.height-v.safe.top-v.safe.bottom-40)/1000);card.scale.set(k);card.position.set((v.width-720*k)/2,(v.height-1000*k)/2);s.children.slice(1).forEach((x)=>{x.visible=false;});s.addChild(card);})()
wait:900
shot:s" 6
  # 7. The list: one column, as many words as you can.
  run "scene=list&fresh&letter=K&cat=city&seed=3" "wait:300
$SEEN
$TYPE
wait:4000
eval:__type(null,['raków','atowice','oszalin','ielce','alisz','onin','rosno','utno','łodzko','ołobrzeg','artuzy','ętrzyn','raśnik','ozienice','widzyn','ijów','openhaga'])
wait:600
shot:s" 7
  echo "$dir"
done
