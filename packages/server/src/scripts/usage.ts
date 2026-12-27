import { readFileSync, writeFileSync } from 'node:fs';
import { traceLines } from '../usage/traces';
import { DATA_DIR } from '../utils/dataDir';
import { startWindow, lookupReceipt, reconcile, snapshot } from '../usage/ledger';
import { renderReport, example } from '../usage/report';

const [command, ...args] = process.argv.slice(2);
function execute() {
  if (command === 'match' && args.length === 0 && !process.stdin.isTTY) {
    const found = lookupReceipt(DATA_DIR, readFileSync(0, 'utf8').replace(/\r?\n$/, ''));
    if (!found) throw new Error('No unique match');
    console.log(
      '窗口 ' +
        found.windowId +
        ' · 流水 #' +
        found.id +
        ' · 第 ' +
        found.attempt +
        ' 次。请核对时间、模型与金额。',
    );
    return;
  }
  if ((command === 'init' || command === 'next') && args.length === 1) {
    startWindow(DATA_DIR, JSON.parse(readFileSync(args[0], 'utf8')), command === 'init');
    return;
  }
  if ((command === 'demo' || command === 'report') && args.length === 1 && args[0].endsWith('.html')) {
    const data = command === 'demo' ? example() : snapshot(DATA_DIR);
    writeFileSync(args[0], renderReport(data, command === 'demo'), { flag: 'wx', mode: 0o600 });
    return;
  }
  if (command === 'otlp' && args.length === 1 && args[0].endsWith('.jsonl')) {
    writeFileSync(args[0], traceLines(snapshot(DATA_DIR)), { flag: 'wx', mode: 0o600 });
    return;
  }
  const [id, job, value] = args;
  if (
    (command === 'charged' || command === 'released') &&
    (args.length === 2 || (command === 'charged' && args.length === 3 && /^(0|[1-9]\d*)$/.test(value))) &&
    /^[1-9]\d*$/.test(id) &&
    /^[0-9a-f]{16}$/.test(job)
  ) {
    reconcile(DATA_DIR, Number(id), job, command, value === undefined ? undefined : Number(value));
    return;
  }
  throw new Error('Invalid usage operation');
}
try {
  execute();
  if (command !== 'match') console.log('操作完成。账单快照需重新导出。');
} catch {
  // Never include command arguments, filesystem paths or provider diagnostics.
  const hints: Record<string, string> = {
    match: '请通过管道输入一个请求号，未匹配或多笔重复时请保留预留。',
    init: '检查目录、日期和价目文件。已有账本时请勿重新初始化。',
    next: '先确认旧窗口已到期，且没有执行中或待核对的请求。',
    charged: '检查编号和任务码，已核对的记录不可重复写入。',
    released: '检查编号和任务码，执行中或已核对的记录不可释放。',
    otlp: '检查账本是否可读，导出时请指定新的 .jsonl 文件名。',
    report: '检查账本是否可读，导出时请指定新的 .html 文件名。',
    demo: '请指定新的 .html 文件名。',
  };
  console.error('操作未完成。' + (Object.hasOwn(hints, command) ? hints[command] : '请参阅 docs/USAGE.md。'));
  process.exitCode = 1;
}
