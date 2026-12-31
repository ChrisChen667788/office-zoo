![OFFICE ZOO · Six coworkers. Who’s bluffing?](assets/showcase/cover-en.jpg)

[Play locally](#play-locally) · [中文](README.md) · [Stable v6.171.5](https://github.com/ChrisChen667788/office-zoo/releases/tag/v6.171.5) · [ModelScope](https://modelscope.cn/models/haozi667788/office-zoo) · [MIT](LICENSE)

# OFFICE ZOO · After Hours

**You voted her out last game. She remembers.**

Play social deduction with a cast of AI coworkers in a fictional office. Follow someone across the floor, compare stories in the meeting, then take a seat and cast your own vote. **Try a scripted six-player game locally without an API key.**

## Play locally

With Node.js 22 and npm installed, run these commands.

```sh
git clone --depth 1 https://github.com/ChrisChen667788/office-zoo.git
cd office-zoo
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). Once the lobby connects, click **Play with six** on a fresh local install. You can watch the entire game. To join the first discussion, choose **占座当鼠人** while everyone is moving, then pick an empty seat. Miss the timer and the AI covers for you.

Refresh an immersive game to return to the same room while it’s still available. Open a shared roster to play with that cast or save a copy with the original avatars. [What changed](docs/CHANGELOG.md)

Choose **Customize** to change the headcount or create a fictional team. With a model configured, the lobby highlights HR negotiation first. You can still choose Classic. Some controls and most guides are in Chinese. Clearing your cross-game memory now discards pending judgments based on those events. [Download the tagged source](https://github.com/ChrisChen667788/office-zoo/archive/refs/tags/v6.171.5.zip) · [Setup guide](docs/DEPLOY.md)

**Self-hosting with moderation enabled?** Replace the old development token before restarting. [Upgrade guide](SECURITY.md)

## You’re Lisa. What’s your opening line?

> “Hang on. Who left the meeting room last?”

![Four screenshots show the office, seat picker, Lisa’s secret CEO role and the question typed on her turn.](assets/showcase/one-round.gif)

That was our opening line. Lisa was voted out in round one. Who would you have questioned first?

[See the floor and seats](assets/showcase/wide-choose.jpg) · [Check Lisa’s role](assets/showcase/wide-badge.jpg) · [Read the original line](assets/showcase/lisa-line.png)

*This sequence uses screenshots from a local v6.171.1 game with scripted dialogue. We entered Lisa’s line through the player controls. Characters and teams are fictional. Your cast and outcome will vary.*

## A vote with a history

In a separate game, Ruby switched her vote to Tony over an old grudge.

![The event log reports Ruby switching her vote to Tony. She says she’ll vote for him every time they meet.](assets/showcase/old-vote.png)

Saving someone, winning together or voting a colleague out can change how they feel about each other. Check the relationship panel after a game. Next time those characters meet, watch who gets the vote. [Read the rules behind a grudge](packages/shared/src/memory/relationships.ts)

## More ways to spend a coffee break

- **Catch a contradiction.** In Classic, follow a quote back to the original line. Press End to catch up. Join as a guest to ask a question when public questions are enabled. [Follow testimony](docs/CLASSIC_READER.md)
- **Try that conversation again.** Connect a model for HR negotiation. Press Esc during a reply to revise your draft. Rehearsing a line after the session leaves your original score intact. [Rehearsal guide](docs/HR_INTERRUPT.md)
- **Just listen.** Follow the speaker and subtitles in Immersive, or tap a title in Workplace Standup to hear an existing set. Likes are grouped by network address, so people on shared networks may see the same results.
- **Pick a team.** Watch two fictional companies compete for market share in a four-on-four game.

[Game settings](assets/showcase/phone-choose.jpg) · [Find a coworker](assets/showcase/phone-roster.jpg) · [Screenshots and press kit](docs/PRESS.md)

## Before you share a replay

Everyone in the room can read live dialogue. As of v6.171.1, hosted replays display the original words only for confirmed AI turns. Human turns and older lines of uncertain origin retain the speaker and round. Local replays keep the text. Check names, events and dialogue before sharing. [Upgrade notes](docs/CHANGELOG.md)

Local Classic and Immersive support scripted play. For improvisation or new standup sets, connect a model in the lobby. Voice is optional. Hosted deployments require your own credentials. A server relays requests to the provider, and connection tests, generation and speech may incur charges. Use a trusted deployment and keep personal details out of prompts. This repository includes application code. Model weights, credits and hosting are separate.

## Inside the office

The [React and Vite client](packages/client/) shows the action. The [Hono and Socket.IO server](packages/server/) runs the game using [shared rules](packages/shared/). The [mini program](packages/miniprogram/) covers a different set of features. [Live first lines](docs/STREAM_COMPATIBILITY.md) are an opt-in local experiment. Timed digital performances and private stories are still being evaluated.

If a vote looks wrong, [open an issue](https://github.com/ChrisChen667788/office-zoo/issues/new/choose) with the mode, round, expected outcome and actual result. Remove personal information from screenshots first.

[Contribute](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changelog](docs/CHANGELOG.md) · [Roadmap](docs/ROADMAP.md) · [Release process](docs/RELEASE_PROCESS.md)
