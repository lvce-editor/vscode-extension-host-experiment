import { accepts, type ExtensionSuite, fixes, reports } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'timonwong.shellcheck',
  version: '0.48.8',
  targetPlatform: 'linux-x64',
  sha256: 'fab6fe47607f7708dbf12a9326ec9191aaff94dec044594aaf0d596215d817ec',
  tests: [
    reports('quote.sh', '#!/bin/bash\necho $1\n', 'Double quote to prevent globbing and word splitting'),
    reports('unused.sh', '#!/bin/bash\nname=1\n', 'name appears unused'),
    reports('missing.sh', '#!/bin/bash\necho "$missing"\n', 'missing is referenced but not assigned'),
    reports('shebang.sh', 'echo a\n', 'Tips depend on target shell and yours is unknown'),
    reports('cd.sh', '#!/bin/bash\ncd /tmp\n', "Use 'cd ... || exit'"),
    reports('backticks.sh', '#!/bin/bash\necho "`date`"\n', 'Use $(...) notation instead of legacy backticks'),
    reports('read.sh', '#!/bin/bash\nread line\necho "$line"\n', 'read without -r will mangle backslashes'),
    reports('syntax.sh', '#!/bin/bash\nif true; then\necho a\n', "Couldn't find 'fi' for this 'if'"),
    accepts('accepts a script without problems', 'clean.sh', '#!/bin/bash\necho a\n‸', 'echo $1\n'),
    reports('posix.sh', '#!/bin/sh\nif [[ a = b ]]; then echo a; fi\n', 'In POSIX sh, [[ ]] is undefined'),
    fixes('ShellCheck: Apply fix for SC2086', 'fix.sh', '#!/bin/bash\necho $‸1\n', '#!/bin/bash\necho "$1"\n'),
  ],
}
