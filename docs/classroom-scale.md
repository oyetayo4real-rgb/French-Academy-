# Live classroom: scale plan and load test

Status: staging only. Nothing here has been proven at 2,000 viewers. 2,000 is an engineering target.

## What is measured vs not
- Security (row level security) on staging: 45 checks pass (lecturer, student, outsider, anonymous).
- Admin, timetable, modules and recordings on staging: 26 checks pass.
- Not measured: real video at scale. The load test below has to be run on a plan that allows it.

## Limits that decide the plan (LiveKit Cloud, checked Dec 2026)
- Build (free): 100 concurrent participants, 50 GB bandwidth, 5,000 connection minutes a month.
- Ship ($50/month): 1,000 concurrent participants, 250 GB, 150,000 connection minutes.
- Scale ($500/month): unlimited concurrent participants, 3 TB, 1.5 million connection minutes.
- Load tests on LiveKit Cloud are capped at 50 publishers and 50 subscribers per run and count against the plan.
- Always confirm numbers on https://livekit.com/pricing before buying.

## Capacity math (connection minutes)
connection minutes = students x lecture minutes.
- 2 hour lecture, 40 students = 4,800 minutes. The free 5,000 minutes is used up by about one such lecture a month.
- 2 hour lecture, 500 students = 60,000 minutes.
- 2 hour lecture, 2,000 students = 240,000 minutes. That needs the Scale plan or an enterprise plan.
- Bandwidth at 1 Mbps per viewer: 2,000 viewers x 2 h = about 1.8 TB for one lecture.
So the free plan is for building and testing only. A real term needs a paid plan, decided with the university.

## What the app already does to save load
- Students only subscribe (no publishing). Speaking students get a short microphone-only ticket (10 minutes at most).
- Adaptive streaming and dynacast are on, so video quality follows each phone's connection.
- Slides are sent as small pictures, not video.
- Student screens refresh with 3 light queries and a full refresh only every 4th time (every 16 to 24 seconds), at jittered intervals, and pause when the tab is hidden.

## Known bottleneck (next engineering step)
Student screens still poll the database. At about 300 students this becomes the first thing to strain, before video does. The fix is to push slide changes, hand decisions and poll openings to students through LiveKit data messages (or Supabase Realtime broadcast) instead of polling. Plan this before a large class.

## Plan to reach large classes
1. Stage A (now): up to the plan's participant limit in one LiveKit room. Pilot with 1 course on Ship.
2. Stage B: add the data-message channel above so student screens stop polling.
3. Stage C: for more than about 1,000 viewers, send an HLS stream (LiveKit egress to HLS or MediaMTX) for watch-only students. Speaking and questions stay on the live room for a small number of people. HLS has a delay of several seconds. The 12 hour HLS limit and egress minutes depend on the plan.
4. Stage D: recordings. LiveKit egress can write MP4 files (3 hour limit per file on Cloud). Until egress is bought, lecturers paste a recording link on the course page.

## How to run the load test (run by the owner, on a paid plan, off hours)
Install the LiveKit CLI, then use the key and secret in your own terminal. Never paste them in chat.

    lk load-test --url wss://YOUR-PROJECT.livekit.cloud --api-key $LIVEKIT_API_KEY --api-secret $LIVEKIT_API_SECRET \
      --room load-test --video-publishers 1 --subscribers 50 --num-per-second 5 --duration 5m

Raise subscribers step by step only if the plan and the acceptable use policy allow it. For larger runs ask LiveKit first. Record: failed connections, packet loss, bitrate per subscriber. Then run the same lecture with real phones on mobile data in two cities.

## Pass marks to agree before the pilot
- 95 percent of students connect within 10 seconds.
- Less than 2 percent packet loss on average.
- Slide change reaches students in under 5 seconds.
- A hand decision reaches the student in under 10 seconds.
