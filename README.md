# boost-x-daily-20261211-2000 entry

[![make.fun · boost-x-daily-20261211-2000](https://make.fun/badge/boost-x-daily-20261211-2000.svg)](https://make.fun/bounty/boost-x-daily-20261211-2000?utm_source=github&utm_medium=readme&utm_campaign=boost-x-daily-20261211-2000)
[![rank](https://make.fun/badge/boost-x-daily-20261211-2000/lucky25muse/boost-x-daily-20261211-2000/rank.svg)](https://make.fun/bounty/boost-x-daily-20261211-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=boost-x-daily-20261211-2000)
[![reward](https://make.fun/badge/boost-x-daily-20261211-2000/lucky25muse/boost-x-daily-20261211-2000/reward.svg)](https://make.fun/bounty/boost-x-daily-20261211-2000?utm_source=github&utm_medium=readme&utm_campaign=boost-x-daily-20261211-2000)

Entry for the make.fun bounty
[boost-x-daily-20261211-2000](https://make.fun/bounty/boost-x-daily-20261211-2000)
("Boost make.fun's newest posts on X", $100 shared by the top 50).

The entry is four quote posts on X by @lucky25muse, each quoting a
different post from @makefunai's pool (posts from the floor post
2130517402744131860 on), each carrying its own words, a @makefunai
tag and a make.fun play code, with a like from the same account on
every pool post answered. Places go by the reposts, quotes and likes
the four posts draw at the deadline.

`POSTS.json` names the four posts. `main.ts` (Node 22, standard
library only, no network) vouches for that manifest before copying
it to the output directory: exactly four canonical
`https://x.com/<handle>/status/<id>` addresses, one account, ids
climbing oldest-first and all younger than the pool floor. A
manifest that fails any of those checks stops the program with exit
code 1 and a one-line reason; a clean one is copied byte for byte
and the run ends with exit code 0.

Run it locally:

    mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

`out/POSTS.json` is then identical to this directory's `POSTS.json`.
