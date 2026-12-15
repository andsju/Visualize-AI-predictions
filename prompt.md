Explaint text-based generative AI systems using some kind of 3D model showing how word predictions using how tokens work

Focuses on how really Generates Text- At its core, generative AI is a prediction machine.

It is trained on massive amounts of text collected from the internet. Before training, that text is cleaned and converted into numbers (because computers don’t “read” words, they process numerical representations of them). 

The model learns patterns in those numbers, patterns that correspond to how words tend to follow one another. During training, it repeatedly tries to predict the next word in a sentence, compares its guess to the actual word, and adjusts its internal parameters to improve.

When generating text, the model calculates which word has the highest probability of coming next based on those learned statistical patterns.

If you type:

“The Eiffel Tower is in…”

The system doesn’t “know geography.” It calculates which word is most statistically likely to come next based on patterns it has “seen” before. Usually, the answer is “Paris, France.”

---

Assignment: 
Create an HTML5 application using canvas

Is it possible to illustrate such a model using: 
- a separate data file width multiple rows of simple scentences:  100+ 1000+ ?
- let me choose a word and see a distance to close combinations depending on the data
- move the "cube of words / numbers" in a 3D plane to check how close / far a word occurs to predict the possible next word
- match correlations, like mother, father, daughter, son, king, queen, uncle, aunt

---

Ok.

Following code changes should from now be carefully analyzed and if possible be implemented. 
Do not change big code blocks. Keep most logic as it is in this application.

Assignement

Make it possible to change language of analyzed and visualized data. 
The application now handles languages in english. This is done using:

./data/sentences.js
./tools/generate-sentences.js

In order to make this workable figure out a way to handle code in `generate-sentences.js` 
Make it possbible to break apart language specific code in `generate-sentences.js` and have this in a separate fil 

Following structure could be an inspiration

├── data
│   ├── en
│   │   └── sentences.js
│   └── sv
│       └── sentences.js
└── tools
    └── generate-sentences.js