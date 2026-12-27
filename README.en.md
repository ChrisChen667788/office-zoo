# OFFICE ZOO · After Hours

**One person has to stay late. Suddenly everyone has something nice to say about a coworker.**

Watch a cast of AI coworkers talk their way out of trouble. Compare alibis in Classic, negotiate with HR in You’re Fired, watch Immersive, search Workplace Standup for a short set, or pick a side in Company Clash.

[Try a round](#try-a-round-locally) · [中文](README.md) · [Latest stable release](https://github.com/ChrisChen667788/office-zoo/releases/latest) · [Changelog](docs/CHANGELOG.md) · [MIT](LICENSE)

![The five entrances to the midnight office](assets/screenshots/18-lobby.jpg)

**Play locally · v6.171.1**　The lobby offers a six-seat scripted game on an unconfigured local server. With a model set up, it opens on the HR negotiation instead.

## Try a round locally

Use Node.js 22 and npm. For a pinned build, add `--branch v6.171.1` immediately after `git clone`.

```sh
git clone https://github.com/ChrisChen667788/office-zoo.git
cd office-zoo
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). Wait for the connection, then choose **Play with six**. On the stable build, choose **Classic** and select six seats. On an unconfigured local server, the preset option uses scripted lines. Immersive also supports this preview. Some controls and content are in Chinese.

![Classic game in progress](assets/screenshots/22-six.jpg)

**v6.171.1** · [Mobile walkthrough](docs/PLAY.md) · [Revisit testimony](docs/CLASSIC_READER.md) · [Interrupt HR and rehearse offline](docs/HR_INTERRUPT.md) · [Live first line](docs/STREAM_COMPATIBILITY.md) (local experiment, off by default). Guides in Chinese.

In Standup, tap a title to listen. Tap the heart next to search to filter liked sets. Likes are grouped by network address, so people on shared networks may see the same results.

Pick a coworker from the roster to follow them on the map. After a disconnect, the game rejoins the same room. A cut-off model reply cannot count as a vote, a script or a score. [See the desktop layout](assets/screenshots/25-classic.jpg).

### Who can read my lines?

Everyone in the room can read a live turn. Hosted replays show dialogue only for confirmed AI turns. For human turns and older entries with no reliable attribution, you’ll see the speaker and round. Local installations keep the original text. Check what your server exposes before sharing a link. [Replay example](assets/screenshots/47-replay.jpg)

## When you want improvisation

Configure your model in the lobby and check it before starting. Hosted deployments require visitor credentials. A trusted server relays requests to your chosen provider. Tests, generation and speech can incur provider charges. Keep private information out of prompts. Text is available when audio fails. This repository contains the app, with no bundled model weights or service credits.

Fixed-length digital performances and private story sessions are research tracks. See the [roadmap](docs/ROADMAP.md) for their acceptance criteria.

[Deploy](docs/DEPLOY.md) · [Contribute](CONTRIBUTING.md) · [Security](SECURITY.md) · [Report a bug](https://github.com/ChrisChen667788/office-zoo/issues/new/choose) · [Press kit](docs/PRESS.md)
