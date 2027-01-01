# The workshop for the avatars

Realistic people for the profiles. Nothing in here runs in the TV yet: it is where the look is made, before it moves to `public/`.

Elijah approved this look. The people stay realistic; what they wear and hold (swords, helmets, effects) is in DoneYungTV's own look and as customizable as the themes.

| File | What it does |
|---|---|
| `human.mjs` | Shapes a body and face from MakeHuman's files, fits clothes, bones and poses. Grown-ups only, always dressed |
| `hair.mjs` | Grows the hair: 18 styles |
| `face.mjs` | Grows beards, and knows where they belong on the skin |
| `rays.mjs` | How open each place is to the light |
| `person.mjs` | Puts one person together |
| `real.js` | Draws them: skin, eyes, hair, cloth, freckles, moles, makeup |
| `people.json` | The people so far |
| `wardrobe.json`, `poses.json` | Clothes that can be dyed, and how they stand |

To see them: put MakeHuman's source in `../mh/app` and its system assets in `../mh/system`, run `node serve.mjs` in this folder and open
`http://localhost:6881/?view=bust&list=[{"who":"marcus"},{"who":"mei"}]`.

## To know
- The bodies, skins and clothes are MakeHuman's (CC0). Its program code (AGPL) is not used. The hair, beards and the drawing are our own.
- `shoes05` and `shoes06` show real brands: leave them out.
- The skin's picture has the face on its side: what is up and down on the face is `u`, not `v`.
- Still to come: small files for the browser (about 2.6 MB a person), moving and emotes, gear and effects, and the screen to make your own.
