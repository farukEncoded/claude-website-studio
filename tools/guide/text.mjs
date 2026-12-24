// The words of both guides. Same steps, same helps; what differs is chosen by `v` (video) or `w` (website).
const D = 'https://farukencoded.github.io/claude-website-studio/'; const N = 'https://farukencoded.github.io/claude-video-studio/';
export const words = (kind) => {
  const v = kind === 'video'; const p = (a, b) => (v ? a : b);
  const S = p('video-studio', 'website-studio'); const Name = p('Video Studio', 'Website Studio'); const repo = `https://github.com/farukEncoded/claude-${S}`; const zip = `${repo}/releases/latest/download/${S}.zip`;
  const other = p('website-studio', 'video-studio'); const Other = p('Website Studio', 'Video Studio'); const thing = p('film', 'website'); const Things = p('films', 'websites'); const folder = p('My films', 'My website');
  const line = `Install the ${S} skill from ${repo} and start it.`;
  return { v, S, Name, repo, zip, other, Other, thing, Things, folder, line, otherSite: p(D, N), otherGuide: p(`${D}guide.html`, `${N}guide.html`), otherLine: `Install the ${other} skill from https://github.com/farukEncoded/claude-${other} and start it.`,
    h1: `From nothing to your first ${thing}`,
    lead: `${p('Six', 'Seven')} steps, and you type one line. Claude does the rest and asks before it installs anything. When your screen looks different, the answer is right below the step.`,
    facts: [
      ['What it costs', `The skill is free. Claude Code belongs to the paid Claude plans: Pro, Max, Ultra, Team and Enterprise. [See the prices](https://claude.com/pricing).`],
      ['How long it takes', p('From an empty computer to a first test film: 2 minutes on Linux, 3 on a Mac, 4 to 5 on Windows, 7 on an older Mac with an Intel chip. Measured on GitHub’s test computers; at home your internet decides.', 'From an empty computer to a first test page: half a minute on Linux, 1 minute on a Mac, 1½ on Windows, 2 on an older Mac with an Intel chip. Measured on GitHub’s test computers; at home your internet decides.')],
      ['What you need', p('Windows 10 or 11, macOS 13 or newer, or Linux, and about 5 GB of free space. No camera, no programs, no knowledge of code.', 'Windows 10 or 11, macOS 13 or newer, or Linux. Usually nothing else: the browser you already have does the work. No knowledge of code.')],
    ],
    ways: [['app', 'The Claude app on my computer', 'Right for most people'], ['cli', 'A terminal or VS Code', 'If you work there anyway'], ['web', 'The browser or my phone', 'Nothing on your computer'], ['chat', 'Only the chat', 'Without Claude Code']],
    steps: [
      { id: 'open', title: 'Open Claude Code', chatTitle: 'Put the skill into Claude', on: 'app cli web chat', parts: [
        { on: 'app', todo: ['Get the Claude app from [claude.com/download](https://claude.com/download), install it and sign in.', 'Click **Code** at the top of the sidebar.', `Under the box where you write, choose **Local**, and next to it a folder on your computer. A new, empty one is best, for example *${folder}*.`], after: 'For this you do not need Node.js, Git or any other program.', win: 'app' },
        { on: 'cli', todo: ['Open a terminal. On Windows, search for **PowerShell** in the Start menu. On a Mac, press Cmd and the space bar and write **Terminal**.', 'Paste the line for your computer and press Enter:'], codes: [['Windows, in PowerShell', 'irm https://claude.ai/install.ps1 | iex'], ['Mac and Linux', 'curl -fsSL https://claude.ai/install.sh | bash']], more: [`Make a folder for your ${Things} and start Claude in it. It opens your browser to sign in.`], codes2: [['Every system, one line after the other', p('mkdir my-films\ncd my-films\nclaude', 'mkdir my-website\ncd my-website\nclaude')]], after: 'You use VS Code? Search for **Claude Code** under Extensions and install it from there.' },
        { on: 'web', todo: ['Open [claude.ai/code](https://claude.ai/code) and sign in. On the phone, tap **Code** in the Claude app.', `Connect GitHub and choose a repository of your own. That is a folder at GitHub; your ${Things} are kept there. None yet? On github.com choose **New repository**, give it a name, tick **Add a README** and create it. Private is fine${p('', ' for the start')}.`, 'Leave the environment on **Default**.'], after: `We tried this on a copy of Claude’s cloud computers, not in a live session yet. Some addresses are closed there until you open them: [see which](#x-cloud).` },
        { on: 'chat', todo: [`Download [${S}.zip](${zip}). Leave the file as it is, do not unpack it.`, 'In Claude, open **Plugins** in the sidebar, then **Add** and **Upload plugin**, and choose the file. If your sidebar says **Customize** instead: **Skills**, the plus sign, **Create skill**, **Upload a skill**.', 'Creating files has to be allowed under **Settings → Capabilities**.'], after: p('There Claude can plan your film and write the script, the list of shots and the captions. The finished film needs Claude Code. We have not tried the upload ourselves yet.', 'There Claude can plan your website and write its words. Building and checking it needs Claude Code. We have not tried the upload ourselves yet.') },
      ], odd: [
        ['x-code', 'app', 'There is no “Code” in my sidebar', 'You only see small pictures? Rest the mouse on them to read their names. Otherwise update the app: on Windows press the Alt key, then **Help → Check for Updates…**, on a Mac **Claude → Check for Updates…**. If it came from the Microsoft Store, the Store updates it.'],
        ['x-plan', 'app cli web', 'It asks me to upgrade', 'Claude Code is not part of the free plan. It comes with Pro, Max, Ultra, Team and Enterprise; [claude.com/pricing](https://claude.com/pricing) shows what they cost. What works without it: choose **Only the chat** above.'],
        ['x-git-first', 'app', 'It asks for Git before it starts', 'Older versions of the app for Windows did that. Update the app: Alt key, then **Help → Check for Updates…**. After that it starts without Git.'],
        ['x-403', 'app cli web', '“Sign in online”, or an error with 403', 'Finish signing in in the browser window that opened. Then close the app completely and open it again. Still there? Sign out and in again, check that your plan includes Claude Code, and see whether a company network or a VPN is in between.'],
        ['x-local', 'app', 'I cannot find “Local”', 'When the box stands in the middle of the window, choose the folder first (**Open a folder**). The place is then called **Runs on**, and there you find **Local**. In older versions the choice stands above the box.'],
        ['x-irm', 'cli', '“irm is not recognized”', 'That is the old Command Prompt. Close it and open **PowerShell**: there every line begins with PS.'],
        ['x-bash', 'cli', '“The token && is not a valid statement separator”, “fsSL” or “bash is not recognized”', 'The line is for another system. On Windows take the one that begins with **irm**.'],
        ['x-path', 'cli', '“claude” is not found', 'Close the terminal and open a new one: only new windows know new programs. If it is still unknown, the last lines of the installer say which folder has to go into the PATH.'],
        ['x-policy', 'cli', '“Running scripts is disabled on this system”', 'This happens when Claude Code was installed with npm. Install it with the line above instead; it does not need that permission.'],
        ['x-safari', 'chat', 'The ZIP has turned into a folder', 'Safari unpacks files by itself. Switch off **Safari → Settings → General → Open “safe” files after downloading** and download it again.'],
      ] },
      { id: 'paste', title: 'Paste one line', on: 'app cli web', parts: [
        { on: 'app cli web', codesFirst: true, codes: [['Paste this into Claude Code and press Enter', line]], text: `Claude opens the instructions that come with the skill, says in a few words what it is about to do, and asks you once.`, win: 'ask' },
      ], odd: [
        ['x-chat', 'app', 'Claude says it cannot install anything', 'You are in the normal chat. Click **Code** in the sidebar and paste the line there.'],
        ['x-allow', 'app cli web', 'It asks for permission again and again', 'That protects you: nothing happens on your computer without your yes. Read the line, then allow it. To be asked less often, change **Manual** under the box to **Accept edits** or **Auto**.'],
        ['x-mode', 'app cli web', 'It writes a plan and then stops', 'The setting under the box is on **Plan**. Change it to **Accept edits** and write “go on”.'],
        ['x-git', 'app cli', '“git” is missing or not found', 'Write: “Use the ZIP instead of git.” Claude then fetches the skill as a file.'],
        ['x-trust', 'app cli web', 'I want to know what I am installing', `A good habit. Write: “Read the repository first and tell me in plain words what it does and what it installs.” Everything is open [on GitHub](${repo}).`],
      ] },
      { id: 'yes', title: 'Say yes', on: 'app cli web', parts: [
        { on: 'app cli web', text: 'Claude lists what is missing on your computer. Programs you already have are used, not changed.', table: p([['The skill', 'Texts and scripts in one folder', 'always'], ['FFmpeg', 'Cuts pictures and sound', 'always, about 120 MB on Windows'], ['HyperFrames and a small Chrome', 'Turn the design into a film', 'always'], ['Node.js', 'Runs the scripts', 'only if it is missing'], ['A free voice', 'Speaks your script', 'when a film needs it, about 350 MB'], ['Hearing speech', 'Makes captions from what is said', 'when a film needs it, about 600 MB']], [['The skill', 'Texts and scripts in one folder', 'always'], ['Node.js', 'Runs the scripts', 'only if it is missing'], ['A small browser', 'Takes pictures and checks your pages', 'only without Chrome, Edge or Brave, about 130 MB'], ['Git and GitHub CLI', 'Put your website online at GitHub', 'only when you want that']]), after: p('The basics are about 300 MB. While they arrive, Claude already asks about your first film.', 'Most computers need nothing but the skill.') },
      ], odd: [
        ['x-stopped', 'app cli web', 'The download stopped in the middle', 'Write: “Go on with the installation.” Parts that have arrived are not fetched again.'],
        ['x-virus', 'app cli', 'Windows or the virus scanner warns me', 'Leave the protection on. Write to Claude which file was stopped; most parts can be had in a second way.'],
        ['x-xcode', 'app cli', 'My Mac wants to install “command line developer tools”', 'Git belongs to them. Click **Install** and wait until it is done. Or cancel and write: “Use the ZIP instead of git.”'],
        ['x-admin', 'app cli', 'It wants the password of the administrator', `You do not need one. Cancel, and write: “Take the private copy.” Everything then goes into a folder of its own in your user account.`],
        ['x-node', 'app cli', '“node” is not recognized', 'Right after installing, only new windows know new programs. Close the app or the terminal completely, open it again and write “go on”.'],
        ...(v ? [['x-space', 'app cli', 'There is not enough space', 'The basics need about 300 MB, voice and captions about 1 GB more, and every film needs room as well. Keep about 5 GB free.']] : [['x-browser', 'app cli', '“No browser found”, but I have one', 'It looks for Chrome, Edge, Brave and Chromium. If yours is in an unusual place, write: “My browser is here:” and the path. Or let it fetch the small one.']]),
        ['x-company', 'app cli', '“certificate”, “SSL”, “proxy” or a timeout', 'You are probably in a company or school network. [This is what helps there](#x-proxy).'],
      ] },
      { id: 'first', title: `Make your first ${thing}`, on: 'app cli web', parts: [
        { on: 'app cli web', text: `Say what you need in your own words, in your own language. One sentence is enough; [the front page has more of them](index.html#${p('programme', 'say')}):`, codes: [['For example', p('Make a 15-second ad for my bakery: the bread is still warm at seven.', 'Make a website for my bakery. The price list is a photo on my desktop.')]], chat: true },
      ], odd: [
        ['x-unknown', 'app cli web', `Claude does not know ${Name}`, `Type a slash and the name: \`/${S}\`. If it is not in the list, write \`/reload-skills\` or start a new session.`],
        ['x-twice', 'app cli', 'It is there twice', `It was installed as a plugin and as a folder. Write: “Remove the plugin ${S} and keep the folder.”`],
        ...(v ? [
          ['x-slow', 'app cli web', 'Making the film takes long', 'Every single picture is drawn: 30 for each second. On our laptop 14 seconds of film took about two minutes. While you are still trying things, stay with pictures, they take seconds: “Show me every scene on one sheet.”'],
          ['x-voice', 'app cli web', 'There is no voice for my language', 'Eight languages have a free voice that runs on your computer. For the others Claude offers a free key from Google, or you speak yourself, with your phone in a quiet room.'],
          ['x-name', 'app cli web', 'A name is spoken wrongly', 'Write how it sounds: “Say Nvidia like En-vidia.”'],
        ] : [
          ['x-heic', 'app cli web', 'My iPhone photos are refused', 'Some computers cannot read the HEIC format. Send the photos to yourself by email or WhatsApp and use those copies.'],
          ['x-fonts', 'app cli web', 'The letters look plain', 'The fonts could not be fetched, usually because there was no internet for a moment. Write: “Build it again.”'],
          ['x-old', 'app cli web', 'It cannot read my old website', 'It only opens pages that everybody can see. For pages behind a login, send screenshots or copy the texts.'],
        ]),
        ['x-limit', 'app cli web', 'The search for free photos has reached its limit', `The free catalogue allows only a few searches a day. Your own photos are better anyway${v ? '; the built-in music list still works' : ''}.`],
        ['x-usage', 'app cli web', '“You’ve hit your session limit”', `That is the limit of your Claude plan, not of the skill. The message says when it goes on. Your ${thing} is saved; later write “Go on with my last ${thing}.”`],
      ] },
      { id: 'change', title: 'Change it in a sentence', on: 'app cli web', parts: [
        { on: 'app cli web', says: p(['Make the headline shorter.', 'Use our dark green.', 'Other music, calmer.', 'The same for TikTok.', 'Also in Spanish.', 'Undo that.'], ['The baguette is 3.40 now.', 'Closed until the 20th.', 'Use our dark green.', 'Put the photos further up.', 'Also in Spanish.', 'Undo that.']), after: p('A small change takes seconds, because Claude only makes a picture of the scene that changed. The film itself is made again when you say it is right. Your films are in the folder **Videos**, under **video-studio**; the finished files are in **exports**.', 'A small change takes seconds, and Claude shows you a picture of the part that changed. Your websites are in the folder **Websites** in your user folder, and each opens with a double click on **index.html** in **docs**.') },
      ], odd: v ? [
        ['x-where', 'app cli', 'I cannot find my film', 'Write: “Open the folder with my film.”'],
        ['x-cut', 'app cli web', 'Buttons of the app cover my text', 'Say where the film is for: “This is for Instagram Reels.” Then the words stay away from the edges where the buttons are.'],
        ['x-inuse', 'app cli', '“The file is in use” or “the folder is in use”', 'OneDrive or Dropbox is just reading it. Wait a moment and write “try again”. A folder that is not synchronised avoids it.'],
      ] : [
        ['x-where', 'app cli', 'I cannot find my website', 'Write: “Open the folder with my website.”'],
        ['x-broken', 'app cli web', 'After a change something looks broken', 'Write “Undo that.” Every step is kept, so you can go back several times.'],
        ['x-inuse', 'app cli', '“The file is in use”', 'OneDrive or Dropbox is just reading it. Wait a moment and write “try again”. A folder that is not synchronised avoids it.'],
      ] },
      ...(v ? [] : [{ id: 'online', title: 'Put it online', on: 'app cli web', parts: [
        { on: 'app cli', todo: ['Write “Put it online.” Claude asks where: free at GitHub Pages, or as a ZIP for the web host you have.', 'For GitHub you need a free account. If you have none, make one at [github.com](https://github.com/signup); Claude then helps you to connect it.', 'Claude shows you the address and what everybody will be able to see. Only after your yes does it go online.'], after: 'GitHub does not allow online shops there. An address of your own, like www.your-bakery.com, costs what your domain shop asks; say “Use my own address” and Claude shows you what to enter.' },
        { on: 'web', todo: ['Write “Put it online.” In the cloud the website goes into the folder **docs** of your repository.', 'On github.com open your repository, then **Settings → Pages**, choose **Deploy from a branch**, **main** and **/docs**, and save.'], after: 'With a free GitHub account the repository has to be public for that.' },
      ], odd: [
        ['x-nopages', 'app cli web', 'The new address shows “404”', 'The first time it can take up to ten minutes. Wait, then load the page again.'],
        ['x-gh', 'app cli', 'It cannot sign in at GitHub', 'Open a terminal, write `gh auth login` and press Enter. Choose GitHub.com and **Login with a web browser**. The terminal shows a short code; enter it on the page that opens. Then write to Claude “Try again.” Never enter a code that somebody sent you.'],
        ['x-private', 'app cli web', 'I do not want to be found yet', 'Then leave this step out. The website works on your computer, and you can send it to friends as a ZIP.'],
        ['x-cache', 'app cli web', 'I still see the old version', 'Your browser has kept it. Hold Ctrl and press F5, on a Mac Cmd, Shift and R. On a phone, open the page in a private window.'],
      ] }]),
      { id: 'fresh', title: 'Keep it fresh, or remove it', on: 'app cli web', parts: [
        { on: 'app cli web', pairs: [[`Update ${Name.toLowerCase()}.`, 'Brings the newest version. It also tells you by itself when there is one.'], [`Download ${Name.toLowerCase()} fresh.`, `Helps when something seems broken. Your settings and ${Things} stay.`], ['Go back to the earlier version.', 'Takes the last update back.'], [`Remove ${Name.toLowerCase()} from this computer.`, `Deletes the folder **.claude/skills/${S}** in your user folder. Your ${Things} stay.`]] },
      ], odd: [
        ['x-plugin', 'app cli', 'I installed it as a plugin', `In a terminal, \`claude plugin update ${S}@${S}\` brings the newest version and \`claude plugin uninstall ${S}@${S}\` removes it. In the app you find it under **Plugins** in the sidebar.`],
        ['x-pc', 'app cli', 'I have a new computer', `Install the skill there with the same line. Copy the folder ${v ? '**Videos/video-studio**' : '**Websites**'} from the old computer; everything in it can be changed further.`],
        ...(v ? [['x-clone', 'app cli', '“This Git copy cannot be updated in place”', `You downloaded the repository with git before 24 December 2026, and its history has changed since. Get a fresh copy: \`git clone ${repo}.git\`. Settings, keys and films are kept elsewhere and stay.`]] : []),
      ] },
    ],
    chatOnly: { title: 'Ask for a plan', text: p('Then say what you need, for example:', 'Then say what you need, for example:'), code: p('Use video-studio. Plan a 15-second ad for my bakery and write the script.', 'Use website-studio. Plan a website for my bakery and write its words.'), after: `When you want the finished ${thing}, come back and choose **The Claude app on my computer** above. The plan can be used there.` },
    help: {
      title: 'Something is in the way?', text: 'These three help most often. Write them into the same chat:',
      first: [['Tell Claude what you see', 'Something is in the way. My screen says: … Find out why, repair it, and tell me in plain words what it was.', 'A screenshot works too: paste it into the box.'], ['Let it check itself', p('Check my video tools.', 'Check website studio.'), 'It names what is missing and repairs it.'], ['Get it fresh', `Download ${Name.toLowerCase()} fresh.`, `Your settings and ${Things} stay.`]],
      groups: [
        ['At work or at school', [
          ['x-proxy', '“certificate”, “SSL”, “proxy” or a timeout', 'The network looks into every connection or sends it through a gate. Ask the people who look after it for two things: the address of the proxy, and the file with the company’s certificates. Give both to Claude and write: “We are behind a proxy.”'],
          ['x-hosts', 'Which addresses have to be open?', p('For the installation: `github.com`, `codeload.github.com`, `raw.githubusercontent.com`, `release-assets.githubusercontent.com`, `nodejs.org`, `registry.npmjs.org`, `storage.googleapis.com`, `fonts.googleapis.com`, `cdn.jsdelivr.net`, and for voice and captions `huggingface.co`. On Macs also `ffmpeg.martin-riedl.de`. For music and photos: `incompetech.com`, `api.openverse.org` and `commons.wikimedia.org`.', 'For the installation: `github.com`, `codeload.github.com`, `raw.githubusercontent.com` and `nodejs.org`. For the letters of your pages: `fonts.googleapis.com` and `fonts.gstatic.com`. For free photos: `api.openverse.org` and `commons.wikimedia.org`. Only without Chrome or Edge also `googlechromelabs.github.io` and `storage.googleapis.com`.')],
          ['x-rights', 'I am not allowed to install programs', 'The skill and its private copies go into your user folder and need no administrator. If even that is blocked, only the people who look after your computer can help.'],
          ['x-off', 'Skills or plugins are switched off', 'With a Team or Enterprise plan, the administrator of your organisation decides about that. Ask them.'],
        ]],
        ['In the browser and on the phone', [
          ['x-cloud', '“The network settings here do not allow …”', `The cloud computers only reach some addresses. Next to the title of the session, open the menu with the three dots, then **Edit environment → Network access → Limited → Allowed domains**, and add one per line: ${p('`incompetech.com` for the built-in music; `api.openverse.org`, `*.wikimedia.org`, `images.rawpixel.com` and `cdn.stocksnap.io` for free photos; `huggingface.co` and `*.hf.co` for captions from speech. Designs, letters and the free voice work without any of them.', '`api.openverse.org`, `*.wikimedia.org`, `images.rawpixel.com` and `cdn.stocksnap.io` for free photos, and the address of your old website if Claude should read it. The rest works without.')} It takes about a minute until they are open.`],
          ['x-gone', 'The next time the skill is gone', 'The cloud computer is taken away when you are done. Write: “Save the skill in my repository.” Then it is there in the next session.'],
          ['x-sent', `Where is my ${thing}?`, p('Claude sends it to you in the chat. The project itself lies in the folder **videos** of your repository when you let Claude save it there.', 'Claude shows you pictures in the chat. The website itself lies in the folder **websites** of your repository when you let Claude save it there.')],
        ]],
        ['Other ways to install', [
          ['x-asplugin', 'As a plugin', `In a terminal: \`claude plugin install ${S} --marketplace farukEncoded/claude-${S}\`. Choose only one way, so that it is not there twice.`],
          ['x-installer', 'With one line, without asking Claude', `Windows, in PowerShell: \`irm https://raw.githubusercontent.com/farukEncoded/claude-${S}/main/install.ps1 | iex\`. Mac and Linux: \`curl -fsSL https://raw.githubusercontent.com/farukEncoded/claude-${S}/main/install.sh | bash\`.`],
          ['x-hand', 'By hand', `Download [the ZIP](${zip}), unpack it, and put the folder **${S}** into **.claude/skills** in your user folder. If **skills** does not exist, make it. Then write \`/${S}\` in Claude Code.`],
          ['x-agents', 'Into another agent', `\`npx skills add farukEncoded/claude-${S} -g\`, or copy the folder **${S}** into its skills folder.`],
        ]],
      ],
      last: `Not in the list? [Write to us on GitHub](${repo}/issues): which step, which system, and what the screen said. Never send keys or passwords.`,
    },
    sister: p('You have the films. Now the page they belong on.', 'You have the page. Now a film for it.'),
  };
};
