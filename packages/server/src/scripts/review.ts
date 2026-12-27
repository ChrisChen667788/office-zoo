import { review } from '../review/files';
try {
  console.log(review(process.argv.slice(2)));
} catch {
  console.error(
    '无法生成。请检查语料版本、批次、评审顺序、完整性与目录权限。输出请用新目录。\n用法见 docs/REVIEW.md。',
  );
  process.exitCode = 1;
}
