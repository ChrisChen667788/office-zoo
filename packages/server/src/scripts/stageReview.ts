import { read } from '../review/recutRead';
import { stageManifest, inspectStage, pendingReview } from '../review/stageApproval';
try {
  const [action, file, ...rest] = process.argv.slice(2);
  const manifest = stageManifest();
  if (action === '--template' && !file)
    console.log(JSON.stringify(pendingReview(manifest), null, 2));
  else if (action === '--check' && file && !rest.length) {
    const { complete, voice, hasText, reasons, invalid } = inspectStage(
      manifest,
      JSON.parse(read(file, 180000).toString()),
    );
    console.log(
      JSON.stringify(
        { complete, voice, englishBeats: hasText.filter(Boolean).length, invalid, reasons },
        null,
        2,
      ),
    );
    if (!complete) process.exitCode = 1;
  } else throw Error();
} catch {
  console.error('Use --template or --check <local review.json>. Check the assets and input format.');
  process.exitCode = 2;
}
