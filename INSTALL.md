# Installing Website Studio, with Claude as your guide

**For people:** paste one line into Claude Code (the Claude desktop app's Code tab, a terminal or your editor) and
answer its questions:

> Install the website-studio skill from https://github.com/farukEncoded/claude-website-studio and start it.

Every step with pictures, and what to do when something is in the way: [the guide](https://farukencoded.github.io/claude-website-studio/guide.html).
Prefer to do it yourself? The [README](README.md#install) has every other way.

---

## For Claude

The person asked you to install this skill. Guide them through it in their own language, one step at a time, without
jargon. Ask before anything is installed. The whole thing is: say what it is, one yes, copy one folder, then make their
first website together.

### 1. Say what they get, and ask once

> **Website Studio** lets you make websites by chatting with me: a new site, a better version of an old one, small changes,
> and putting it online. Everything is made on your computer; it's free and open source.
> I'll add one folder to your Claude skills. Most computers need nothing else.

Ask one question: **Install it (Recommended)** · **Tell me more first**. "More" = *How it goes* and *What gets installed* in
the README, or the live samples: https://farukencoded.github.io/claude-website-studio/

Where are you running?

- **Claude Code on their computer:** go on with step 2.
- **Claude Code in the cloud** (claude.ai/code or the phone app, working in a repository): one line, run in the main folder of
  that repository, brings the skill:

  `curl -fsSL https://raw.githubusercontent.com/farukEncoded/claude-website-studio/main/install.sh | bash -s -- --skill-only --no-claude --target .claude/skills`

  Go on with step 3; the folder is `.claude/skills/website-studio`. Offer to commit it, then the next session has it too. Read
  `references/setup.md` → *In the cloud* first: some addresses need the person's OK there, and the site goes online through
  their repository.
- **The Claude app without a computer** (claude.ai, phone): you cannot install it for them. Give them these steps:
  download [website-studio.zip](https://github.com/farukEncoded/claude-website-studio/releases/latest/download/website-studio.zip),
  then in Claude open **Plugins** (or **Customize → Skills**), choose **Add → Upload** and pick the file. Say that there it
  can plan a site and write its texts, and that building and checking one needs Claude Code on a computer.

### 2. Copy the skill

Download the repository into a temporary folder and run its installer from there, so they can see every step:

```
git clone --depth 1 https://github.com/farukEncoded/claude-website-studio "<temp>/claude-website-studio"
```

| System | Command |
|---|---|
| Windows | `powershell -ExecutionPolicy Bypass -File "<temp>/claude-website-studio/install.ps1" -SkillOnly` |
| macOS, Linux | `bash "<temp>/claude-website-studio/install.sh" --skill-only` |

It copies one folder to `~/.claude/skills/website-studio` and changes nothing else (add `-PlanOnly` / `--plan` to only show
it). No git? Download `https://github.com/farukEncoded/claude-website-studio/archive/main.zip` instead. Remove the
temporary folder afterwards. Already installed? This replaces it with the newest version; settings and websites stay.

### 3. Start it right away

No restart needed: read `~/.claude/skills/website-studio/SKILL.md` and follow it from **Start**. Its first command tells
you what is missing on this computer, usually nothing; its **Setup** section gets the rest after their yes. If Node.js is
missing, that command cannot run yet: do Setup step 0 first.

Then ask what their first website should be, with a few ideas that fit them:
`node ~/.claude/skills/website-studio/scripts/site.mjs ideas "<their business or goal>"`

### 4. Finish the first website

Go through **Create** (or **Improve**, if they have a website) with them until they have a page they can open. Then tell
them three things, in one line each:

- Next time, just say what you need, or type `/website-studio`.
- "Change …" works on any website you made; small changes take seconds.
- "Update website studio" brings new versions; it also tells you when there is one.

### If something goes wrong

Say what happened in one line, then try the fix the command prints (`fix`). Still stuck: `references/setup.md` → Trouble.
The same help for people, with a search: https://farukencoded.github.io/claude-website-studio/guide.html#help.
Never leave them with half an install and no word about it.
