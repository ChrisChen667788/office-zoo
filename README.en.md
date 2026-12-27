# OFFICE ZOO · After Hours

**One person has to stay late. Suddenly everyone has something nice to say about a coworker.**

Watch a cast of AI coworkers talk their way out of trouble. Compare alibis in Classic, negotiate with HR in You’re Fired, watch Immersive, search Workplace Standup for a short set, or pick a side in Company Clash.

[中文](README.md) · [Latest stable release](https://github.com/ChrisChen667788/office-zoo/releases/latest) · [Changelog](docs/CHANGELOG.md) · [MIT](LICENSE)

![The five entrances to the midnight office](assets/screenshots/14-midnight.jpg)

## Try a round locally

Use Node.js 22 and npm. For a pinned build, add `--branch v6.169.6` immediately after `git clone`.

```sh
git clone https://github.com/ChrisChen667788/office-zoo.git
cd office-zoo
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). Wait for the connection, choose **Classic** and start a six-seat game. On an unconfigured local server, the preset option uses scripted lines. Immersive also supports this preview. Some controls and content are in Chinese.

![Classic game in progress](assets/screenshots/16-classic.jpg)

**v6.170.0-alpha.2 preview** · [Revisit testimony](docs/CLASSIC_READER.md) · [Cancel an HR reply](docs/HR_INTERRUPT.md) · [Live first line](docs/STREAM_COMPATIBILITY.md) (local experiment, off by default). Guides in Chinese.

## When you want improvisation

Configure your model in the lobby and check it before starting. Hosted deployments require visitor credentials. A trusted server relays requests to your chosen provider. Tests, generation and speech can incur provider charges. Keep private information out of prompts. Text is available when audio fails. This repository contains the app, with no bundled model weights or service credits.

Fixed-length digital performances and private story sessions are research tracks. See the [roadmap](docs/ROADMAP.md) for their acceptance criteria.

[Deploy](docs/DEPLOY.md) · [Contribute](CONTRIBUTING.md) · [Security](SECURITY.md) · [Report a bug](https://github.com/ChrisChen667788/office-zoo/issues/new/choose) · [Press kit](docs/PRESS.md)
