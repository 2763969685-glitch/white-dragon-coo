import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve, join } from 'node:path';

const app = resolve(process.argv[2] || '');
if (!existsSync(join(app, 'node_modules/cortico-world-desktop-pet/web/kit/body.js'))) {
  throw new Error('请提供 Coopanion 的 resources/app 目录，需包含可读取的桌宠运行库。');
}
for (const suite of ['motion-test','roam-test','journey-test','profile-test','flight-test','quarter-test','hands-test','balance-test','stress']) {
  execFileSync(process.execPath, ['tests/dragon-' + suite + '.mjs', app], {stdio:'inherit'});
}
