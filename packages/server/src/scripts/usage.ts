import { forecast, statement } from '../usage/forecast';
import { showPlan } from '../usage/showPlan';
import { readSync, readFileSync, writeFileSync } from 'node:fs';
import { traceLines } from '../usage/traces';
import { DATA_DIR } from '../utils/dataDir';
import { startWindow, lookupReceipt, reconcile, snapshot } from '../usage/ledger';
import { renderReport, example } from '../usage/report';

const [command, ...args] = process.argv.slice(2);
function readManifest() {
  const buf = Buffer.alloc(128 * 1024 + 1);
  let size = 0;
  while (size < buf.length) {
    const n = readSync(0, buf, size, buf.length - size, null);
    if (!n) return JSON.parse(buf.toString('utf8', 0, size));
    size += n;
  }
  throw Error('Manifest too large');
}

function execute() {
  if (command === 'show' && args.length === 0 && !process.stdin.isTTY) {
    const result = showPlan(readManifest(), () => snapshot(DATA_DIR));
    console.log(JSON.stringify(result, null, 2));
    if (!['local', 'fits'].includes(result.state)) process.exitCode = 2;
    return;
  }
  if (command === 'receipt' && args.length === 1 && /^[1-9]\d*$/.test(args[0])) {
    console.log(JSON.stringify(statement(snapshot(DATA_DIR), Number(args[0])), null, 2));
    return;
  }
  if (command === 'plan' && args.length === 1 && /^(0|[1-9]\d{0,5})$/.test(args[0])) {
    const result = forecast(snapshot(DATA_DIR), Number(args[0]));
    console.log(JSON.stringify(result, null, 2));
    if (!['fits', 'local'].includes(result.state)) process.exitCode = 2;
    return;
  }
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
  if (command !== 'show' && command !== 'receipt' && command !== 'match' && command !== 'plan')
    console.log('操作完成。账单快照需重新导出。');
} catch {
  // Never include command arguments, filesystem paths or provider diagnostics.
  const hints: Record<string, string> = {
    show: '请通过标准输入传入单场清单，最多 1000 项、128 KiB。请勿附台词、密钥或文件路径。',
    receipt: '请输入账本内的流水号。查询只读，不会重新提交。',
    plan: '请输入预计新增请求次数（0–100000）。需先有有效账本，无法核对时请勿发单。',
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
