"""Builds home props on Legion. Pass the other scripts as inputs; only.txt lists ids to build (empty: all).

  games/kitten/tools/home/build.sh [id...]
"""
import os
import sys
import traceback

work = sys.argv[-1]
sys.path.insert(0, work)
sys.dont_write_bytecode = True
import kit  # noqa: E402
import kitchen  # noqa: E402
import bathroom  # noqa: E402
import living  # noqa: E402
import bedroom  # noqa: E402
import care  # noqa: E402
import play  # noqa: E402
import extra  # noqa: E402
import wear  # noqa: E402
import wings  # noqa: E402
import balcony  # noqa: E402
import luxury  # noqa: E402
import chores  # noqa: E402
import pranks  # noqa: E402
import wild  # noqa: E402
import packs  # noqa: E402

only = open(os.path.join(work, "only.txt")).read().split()
failed = 0
for module in (kitchen, bathroom, living, bedroom, care, play, extra, wear, wings, balcony, luxury, chores, pranks, wild, packs):
    for name, make in module.PROPS.items():
        if only and name not in only and module.__name__ not in only:
            continue
        try:
            kit.write(make(), os.path.join(work, "out", name + ".glb"))
        except Exception:
            failed += 1
            print("FAILED", name)
            traceback.print_exc()
sys.exit(1 if failed else 0)
