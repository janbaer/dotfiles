# Dictation vocabulary

When a proper noun is still wrong in text Jan dictated (a prompt or a note), add it to `~/.config/dictate/vocabulary.txt`. `dictate.sh` reads the file at runtime. Not for code, quoted output or text from other people.

All three must hold:

1. It is a **proper noun**: a person, company, product or host name, not an ordinary word or a phrase.
2. The wrong spelling is a **speech-recognition error**: it sounds like the right one ("Computer Center" for *Computacenter*, "Kates" for *K3s*). A plain typo is not.
3. The correct spelling is **documented**: in the diary, a repo, a mail, a ticket or Jan's own correction. Never guess, ask instead: a wrong entry makes every future dictation correct towards the wrong spelling.

Skip a term that is already in the file or in `cleanupPrompt` in `nixos-config` (`modules/home/desktop/dictate/dictate.nix`); read both first. Names that stay stable for years (tools, distributions, long-term employers) belong in `cleanupPrompt` on the next occasion, not in the file.

Append the term alone on its own line under the matching comment group (`# Personen`, `# Firmen`, …), creating the group when none fits. Then say in one line that it was added, so Jan can veto it.
