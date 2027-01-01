import { review } from '../review/files';
try {
  const output=review(process.argv.slice(2));
  console.log(output);
  if (['actor', 'actor-pair'].includes(process.argv[2]) && JSON.parse(output).review !== 'verify-editor')
    process.exitCode = 2;
} catch {
  console.error(
    '无法生成。请检查语料版本、批次、评审顺序、完整性与目录权限。输出请用新目录。\n用法见 docs/REVIEW.md。',
  );
  process.exitCode = 1;
}
