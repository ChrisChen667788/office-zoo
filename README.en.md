[![OFFICE ZOO — A mouse in a black suit slides a coffee across the table. Play the short film Which One?](assets/coffee/night-en.jpg)](assets/coffee/which-one.mp4)

[Play locally](#play-locally) · [First game](docs/PLAY.md) · [Stable v6.171.5](https://github.com/ChrisChen667788/office-zoo/releases/tag/v6.171.5) · [ModelScope](https://modelscope.cn/models/haozi667788/office-zoo) · [中文](README.md)

# OFFICE ZOO · After Hours

> “No hard feelings about that vote?”
>
> “Which one? You voted me out twice.”

Play social deduction with AI coworkers in a fictional office. Follow someone across the floor, pull up an earlier statement or take their seat and vote. **Some grudges last longer than the game.**

[Watch Which One? · 12s AI short](assets/coffee/which-one.mp4) · [See the game](#take-rubys-seat) · [Play The Swing Vote on OpenAgent](https://www.openagent.org/agents/agent-065034507d025f82)

<details>
<summary>Watch the animated preview · a MiniMax H3 short inspired by the voting rules</summary>

![The mouse offers coffee. The cat pushes it back. She remembers both votes.](assets/coffee/which-one.gif)

The film dramatizes the rules. The screenshots below show the game itself. [Media kit](docs/PRESS.md)

</details>

## Take Ruby’s seat

Everyone is arguing about who’s been slacking off. Ruby gets the floor. A player types, **“You said you never went into the meeting room. Who brought the coffee?”**

<img src="assets/coffee/input.png" width="508" alt="The local replay marks Ruby’s question about the coffee as a human turn.">

David gets voted out first. Ruby goes next. What would you have asked instead?

![Pick a seat in Classic, review the six-player result, then follow a speaker in a separate Immersive game.](assets/coffee/screens-en.jpg)

[Choose a seat](assets/coffee/seat.jpg) · [Results](assets/coffee/result.jpg) · [Immersive](assets/coffee/listen.jpg) · [Desktop map](assets/coffee/board.jpg)

*Local v6.171.5, captured in Chrome at narrow viewport sizes. The AI used scripted lines. The coffee was the player’s idea. The Swing Vote on OpenAgent is a separate single-player text game with platform billing.*

## Who gets Ruby’s next vote?

AI Ruby plans to vote for Lisa. Tony is also on the ballot. He’s voted Ruby out twice. **Does she stick with Lisa?**

<details>
<summary>Reveal three outcomes with the same starting ballot</summary>

| What Tony did | Ruby’s score toward Tony | Final vote |
| --- | ---: | --- |
| Voted her out once | −32 | Lisa |
| Voted her out twice | −64 | **Tony** |
| Voted her out twice, then saved her | −26 | Lisa |

These isolated [rule checks](packages/shared/src/memory/relationships.ts) start at zero, with the two on opposing teams. At −60 or below, Ruby’s strongest eligible grudge can redirect an AI vote. A valid vote cast by a human stays as submitted. [Reproduce the examples](docs/PLAY.md#复算三张票)

</details>

In a separate eight-player replay, Ruby switched her vote to Tony. “You again? I’ll vote for you every time.”

<img src="assets/coffee/switch.png" width="508" alt="An actual replay event records Ruby switching her vote to Tony over a grudge.">

## Play locally

**Try a scripted six-player game without an API key.** Install Node.js 22 and npm, then run

```sh
git clone --depth 1 https://github.com/ChrisChen667788/office-zoo.git
cd office-zoo
npm ci
npm run dev
```

1. Open [localhost:5173](http://localhost:5173) and choose **Play with six** on a fresh local install. If you already have a model configured, open Classic.
2. To play, choose **占座当鼠人** while the cast is moving. Pick a seat, speak on your turn, then vote. The AI covers missed turns.
3. To watch, open the roster and follow a coworker. Click a quote to revisit the original line. Press `End` to catch up.

Some controls and guides are in Chinese. [Custom rosters](docs/PLAY.md) · [Setup and troubleshooting](docs/DEPLOY.md) · [Download stable](https://github.com/ChrisChen667788/office-zoo/archive/refs/tags/v6.171.5.zip)

## More ways to play

- **Ask one question.** Join as a guest in Classic. With public questions enabled, a character may respond using their movement history. [Follow testimony](docs/CLASSIC_READER.md)
- **Try the conversation again.** Connect a model and start an HR negotiation. Press `Esc` to revise a reply. Rehearse one line after the session without changing your score. [Rehearsal guide](docs/HR_INTERRUPT.md)
- **Listen.** Follow the speaker and subtitles in [Immersive](assets/coffee/listen.jpg), or search [Workplace Standup](assets/coffee/mic.jpg) for 周报. Tap a title to play. Likes are counted by network address.
- **Pick a side.** Run a four-on-four match between two fictional companies.

## What changed the game?

| Release | New ways to play |
| --- | --- |
| [v6.171.0](docs/HR_INTERRUPT.md) | Ask public questions, interrupt an HR reply, then rehearse a better line. |
| [v6.170.0](docs/PLAY.md) | Start a six-player game in one click, locate a speaker and trace a quote. |
| [v6.169.6](assets/coffee/mic.jpg) | Browse the lobby by mode and find a short set by topic or voice. Read along if audio fails. |
| [v6.160](https://github.com/ChrisChen667788/office-zoo/releases/tag/v6.160) | Take a seat in a live game, speak and vote for yourself. |

**Maintenance · v6.171.1–v6.171.5** keeps your active immersive room on refresh, preserves shared avatars, limits hosted replay text and prevents cleared judgments from returning. [Milestones and upgrade notes](docs/CHANGELOG.md)

Back up data before upgrading an existing installation. An existing pgvector database needs schema change privileges. Replace old development tokens before restarting moderation. [Security guide](SECURITY.md)

## Before you share

Everyone at the table sees live dialogue. Hosted replays keep the original text only for confirmed AI turns. Human and unverified turns show the speaker and round. Local replays keep the text. Check names, events and dialogue before sharing.

Local Classic and Immersive support scripted play. For improvisation or original standup sets, connect a model. Voice is optional. Hosted deployments require your own credentials. A server relays requests. Tests, generation and speech may cost money. Use a trusted deployment and avoid personal data. Model weights, credits and hosting are separate.

[Web client](packages/client/) · [Server](packages/server/) · [Rules](packages/shared/) · [Mini program](packages/miniprogram/) · [Contribute](CONTRIBUTING.md) · [Report a problem](https://github.com/ChrisChen667788/office-zoo/issues/new/choose) · [Roadmap](docs/ROADMAP.md) · [Media kit](docs/PRESS.md) · [MIT](LICENSE)
