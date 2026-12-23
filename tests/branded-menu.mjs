import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const android = 'android-native/app/src/main/assets/menu';
const ios = 'ios-native/MenuPhotos';
const expected = [
  "small-bowl.jpg",
  "chicken-kebab.jpg",
  "lamb-kebab.jpg",
  "mix-kebab.jpg",
  "tandoori-paneer-kebab.jpg",
  "falafel-kebab.jpg",
  "breakfast-muffin.jpg",
  "coffee.jpg",
  "cappuccino.jpg",
  "latte.jpg",
  "flat-white.jpg",
  "long-black.jpg",
  "mocha.jpg",
  "chai-latte.jpg",
  "iced-latte.jpg",
  "iced-long-black.jpg",
  "iced-mocha.jpg",
  "coca-cola-classic.jpg",
  "coca-cola-zero-sugar.jpg",
  "sprite.jpg",
  "fanta-orange.jpg",
  "red-bull-energy-drink.jpg",
  "still-water.jpg"
];
for (const file of expected) {
  assert.deepEqual(readFileSync(`${android}/${file}`), readFileSync(`${ios}/${file}`), `Photo mismatch: ${file}`);
}
assert.deepEqual(readdirSync(android).filter(f => f.endsWith('.jpg')).sort(), [...expected].sort());
assert.deepEqual(readFileSync(`android-native/app/src/main/assets/logo.png`), readFileSync(`${ios}/logo.png`));
console.log(`Verified ${expected.length} matching product photos and the Kebbo’s logo.`);
