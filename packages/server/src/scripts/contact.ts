import { read } from '../review/recutRead';
import { contactSheet, inspectContacts } from '../review/contact';
try {
  const [mode, path, ...extra] = process.argv.slice(2);
  const sheet = contactSheet();
  const { format, language, binding } = sheet;
  if (mode === '--sheet' && !path) {
    console.log(
      JSON.stringify({ sheet, review: { format, language, binding, marks: [] } }, null, 2),
    );
  } else if (mode === '--check' && path && !extra.length) {
    const entry = JSON.parse(read(path, 180000).toString());
    const report = inspectContacts(sheet, entry);
    console.log(JSON.stringify(report, null, 2));
    if (report.needsMore > 0 || report.redo.length) process.exitCode = 1;
  } else throw Error();
} catch {
  console.error('请检查本机 ffprobe、四段原片和标注版本。使用 --sheet 或 --check <review.json>。');
  process.exitCode = 2;
}
