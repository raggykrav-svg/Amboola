# Amboola's coding book: short lessons with working code, written by hand.
# Each lesson goes into Amboola's memory (it looks lessons up when you ask), and
# build_data.py makes training conversations from them at every level.
#
# ### Title          starts a lesson
# q: ... | ...      ways people ask about it
# text              the lesson (Markdown, with code blocks)
# more:             an extra part that only the High level adds

LESSONS = r"""
### What coding is
q: what is coding | what is programming | what is code | what does a programmer do | what is a program
Coding means writing instructions for a computer. The computer can't guess what you want, so you tell it step by step, in a programming language like JavaScript or Python. A list of these instructions is called a program. Games, apps, websites and even AIs like me are programs.
```js
console.log("Hello, world!");
```
This one line of JavaScript prints Hello, world!
more: Coding is like writing a recipe. Each step must be clear and in the right order. When something goes wrong, that's called a bug, and finding and fixing it is called debugging. Every programmer makes bugs, so fixing them is a normal part of coding.

### Which language to learn first
q: which programming language should i learn first | what language should i learn | best language for beginners | what coding language is easiest | should i learn python or javascript
Good first languages are JavaScript and Python. JavaScript runs in every web browser, so you can make websites and games and see them right away. Python is very easy to read, and it's great for learning, science, AI and small tools. If you love games on the web, start with JavaScript. If you want the easiest start, try Python.
more: After that, you can learn C# for Unity games, C++ for Unreal Engine, Lua for Roblox, or GDScript for Godot. The ideas you learn first, like variables, loops and functions, work in every language.

### How to start learning to code
q: how do i learn to code | how to start coding | teach me coding | i want to learn programming | how can i become a programmer | teach me javascript from zero
Start small and build things you like. Learn one idea at a time: variables, then if statements, then loops, then functions. After each idea, make a tiny project with it, like a number guessing game. Coding a little every day beats coding a lot once a week.
more: A good path: 1. Learn HTML to make a page. 2. Add CSS to make it look nice. 3. Add JavaScript to make it do things. 4. Make a small game, like Snake or Pong. 5. Put it online with GitHub Pages and share it. When you get stuck, read the error message carefully: it usually says exactly what went wrong.

### Variables
q: what is a variable | how do variables work | how do i make a variable | variables in javascript | what is let | what is const | difference between let and const
A variable is a named box that stores a value, like a score or a name. In JavaScript, use `let` for values that change and `const` for values that stay the same.
```js
let score = 0;
const playerName = "Alex";
score = score + 10;
console.log(playerName + " has " + score + " points");
```
This prints Alex has 10 points.
more: Pick clear names like `score` or `enemySpeed` instead of `x` or `s`. Names can't have spaces, so programmers write words together like `playerLives`. Avoid `var`, the old way, because `let` and `const` cause fewer bugs.

### Variables in Python
q: variables in python | how do i make a variable in python | python variables
In Python you make a variable just by giving it a value. You don't need `let` or `const`.
```python
score = 0
name = "Alex"
score = score + 10
print(name, "has", score, "points")
```
This prints Alex has 10 points.

### Data types
q: what are data types | what is a string | what is a boolean | what is an integer | what is a number in code | types in programming
Values in code have types. A number is like `42` or `3.14`. A string is text in quotes, like `"hello"`. A boolean is `true` or `false`. Lists (arrays) hold many values, and objects hold named values.
```js
let lives = 3;              // number
let title = "Space Race";   // string
let gameOver = false;       // boolean
let colors = ["red", "blue"]; // array
let player = { x: 10, y: 20 }; // object
```

### Strings
q: how do strings work | how do i join strings | string methods | how do i make text uppercase | template strings | how to combine text in javascript
A string is text. You can join strings with `+`, or put values inside backticks with `${}`.
```js
const name = "Alex";
const greeting = `Hi ${name}!`;
console.log(greeting.toUpperCase()); // HI ALEX!
console.log(greeting.length);        // 8
```
more: Useful string tools: `.includes("hi")` checks if text contains something, `.split(" ")` turns text into a list of words, `.trim()` removes spaces at the ends, and `.replace("a", "b")` swaps text.

### If statements
q: what is an if statement | how does if else work | how do i make decisions in code | if else javascript | conditions in code | what is else if
An if statement runs code only when something is true. `else` runs when it isn't.
```js
let score = 120;
if (score >= 100) {
  console.log("You win!");
} else if (score >= 50) {
  console.log("Almost there!");
} else {
  console.log("Keep trying!");
}
```
Use `===` to check if two things are equal, `!==` for not equal, `&&` for and, `||` for or.

### If statements in Python
q: if statement in python | python if else | how does elif work | conditions in python
Python uses `if`, `elif` and `else`, with a colon and indented lines instead of curly brackets.
```python
score = 120
if score >= 100:
    print("You win!")
elif score >= 50:
    print("Almost there!")
else:
    print("Keep trying!")
```

### For loops
q: what is a for loop | how do for loops work | how do i repeat code | loop in javascript | for loop example | how to loop
A for loop repeats code a set number of times. It has three parts: a start, a condition, and a step.
```js
for (let i = 0; i < 5; i++) {
  console.log("Lap " + i);
}
```
This prints Lap 0 up to Lap 4. `i++` adds 1 to `i` after each loop.
more: To go through every item in a list, use `for...of`:
```js
const fruits = ["apple", "banana", "cherry"];
for (const fruit of fruits) {
  console.log(fruit);
}
```
Make sure every loop can end, or it runs forever and freezes the page.

### For loops in Python
q: for loop in python | python loops | how does range work | loop through a list in python
In Python, `for` goes through a list or a `range` of numbers.
```python
for i in range(5):
    print("Lap", i)

for fruit in ["apple", "banana", "cherry"]:
    print(fruit)
```
`range(5)` gives 0, 1, 2, 3 and 4.

### While loops
q: what is a while loop | how does while work | while loop example | difference between for and while
A while loop repeats as long as a condition is true. Use it when you don't know how many times to repeat.
```js
let fuel = 3;
while (fuel > 0) {
  console.log("Flying! Fuel: " + fuel);
  fuel = fuel - 1;
}
console.log("Out of fuel");
```
Always change something inside the loop so the condition becomes false, or the loop never ends.

### Functions
q: what is a function | how do functions work | how do i make a function | functions in javascript | what is a parameter | what does return do
A function is a named block of code you can use again and again. It can take inputs (parameters) and give back a result with `return`.
```js
function add(a, b) {
  return a + b;
}
console.log(add(2, 3)); // 5
```
There's also a short way to write functions, called an arrow function:
```js
const double = (n) => n * 2;
console.log(double(4)); // 8
```
more: Good functions do one job and have names that say what they do, like `movePlayer` or `drawScore`. Splitting a big program into small functions makes it much easier to read and fix.

### Functions in Python
q: functions in python | how do i make a function in python | def in python | python def
In Python you make a function with `def`.
```python
def add(a, b):
    return a + b

print(add(2, 3))  # 5
```

### Arrays
q: what is an array | how do arrays work | how do i make a list in javascript | array methods | how to add to an array | push and pop
An array is a list of values in order. Each item has a number called its index, starting at 0.
```js
const enemies = ["slime", "bat", "ghost"];
console.log(enemies[0]);    // slime
enemies.push("dragon");     // add to the end
console.log(enemies.length); // 4
enemies.pop();              // remove the last one
```
more: Handy array tools: `.map()` makes a new array by changing each item, `.filter()` keeps only some items, `.find()` finds the first match, and `.forEach()` runs code for each item.
```js
const scores = [5, 12, 8];
const doubled = scores.map((s) => s * 2);   // [10, 24, 16]
const big = scores.filter((s) => s > 6);    // [12, 8]
```

### Lists in Python
q: lists in python | python list | how do i add to a list in python | append in python
A list in Python holds values in order, inside square brackets.
```python
enemies = ["slime", "bat", "ghost"]
enemies.append("dragon")
print(enemies[0])     # slime
print(len(enemies))   # 4
```

### Objects
q: what is an object | how do objects work | objects in javascript | what is a property | what is json
An object stores named values called properties. It's perfect for things in a game, like a player.
```js
const player = { name: "Alex", x: 100, y: 50, lives: 3 };
player.x = player.x + 5;
console.log(player.name + " has " + player.lives + " lives");
```
JSON is a way to write objects as text, so they can be saved or sent over the internet: `JSON.stringify(player)` turns an object into text and `JSON.parse(text)` turns it back.

### Dictionaries in Python
q: dictionary in python | python dict | what is a dictionary | key value pairs
A dictionary stores values by name (keys), inside curly brackets.
```python
player = {"name": "Alex", "lives": 3}
player["lives"] = player["lives"] - 1
print(player["name"], "has", player["lives"], "lives")
```

### Classes
q: what is a class | how do classes work | object oriented programming | what is oop | class in javascript | what is a constructor
A class is a blueprint for making objects of the same kind, like many enemies. The constructor sets up each new object.
```js
class Enemy {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.speed = 2;
  }
  move() {
    this.x -= this.speed;
  }
}
const bat = new Enemy(300, 100);
bat.move();
console.log(bat.x); // 298
```

### Classes in Python
q: class in python | python classes | how do i make a class in python | self in python
Python classes use `__init__` to set things up and `self` for the object itself.
```python
class Enemy:
    def __init__(self, x):
        self.x = x
        self.speed = 2

    def move(self):
        self.x -= self.speed

bat = Enemy(300)
bat.move()
print(bat.x)  # 298
```

### Comments
q: what is a comment | how do i write comments | comments in code
Comments are notes for people. The computer skips them. In JavaScript, use `//` for one line and `/* */` for many lines. In Python, use `#`.
```js
// Move the player to the right
player.x += 5;
```

### Random numbers
q: how do i make a random number | random in javascript | math.random | random number between 1 and 10 | how to pick something random
`Math.random()` gives a random number from 0 up to (but not including) 1. Multiply and round it to get whole numbers.
```js
// A random whole number from 1 to 10
const roll = Math.floor(Math.random() * 10) + 1;

// Pick a random item from a list
const colors = ["red", "blue", "green"];
const pick = colors[Math.floor(Math.random() * colors.length)];
```
In Python, use `import random` and then `random.randint(1, 10)` or `random.choice(colors)`.

### Errors and debugging
q: how do i fix errors | what is debugging | how do i debug | my code doesnt work | why is my code not working | how to find bugs | what is a bug
Debugging means finding and fixing bugs. Start with the error message: it tells you what went wrong and on which line. Then check that line and the lines just before it. Use `console.log` to print values and see what your code is really doing.
```js
console.log("player x is", player.x);
```
Common bugs: a typo in a name, a missing bracket or quote, using a variable before it has a value, or `=` (set) instead of `===` (compare).
more: A good way to debug: 1. Make the bug happen again. 2. Read the exact error. 3. Guess what causes it. 4. Test your guess with a `console.log`. 5. Fix the real cause, not just the symptom. If you're stuck, explain the code line by line out loud. This is called rubber duck debugging, and it works surprisingly well.

### Common error messages
q: what does undefined mean | what is a syntax error | cannot read properties of undefined | is not defined error | what is a typeerror | referenceerror
- `ReferenceError: x is not defined`: you used a name that doesn't exist. Check the spelling, and make the variable first.
- `TypeError: Cannot read properties of undefined`: something you expected to be an object is empty (`undefined`). Check where it gets its value.
- `SyntaxError`: the code isn't written correctly, often a missing `)`, `}` or quote.
- `undefined` means a variable has no value yet.

### The browser console
q: what is the console | how do i open the console | console.log | developer tools | how to see errors in the browser
The console is where the browser shows messages and errors. Open it with F12, or Ctrl+Shift+J (Cmd+Option+J on a Mac), in Chrome or Edge. `console.log()` prints anything there, which is the easiest way to see what your code is doing.

### HTML
q: what is html | how do i make a website | html basics | how does html work | make a web page | html tags
HTML is the language of web pages. It uses tags to mark headings, text, pictures and buttons.
```html
<!DOCTYPE html>
<html>
<head>
  <title>My Page</title>
</head>
<body>
  <h1>Hello!</h1>
  <p>This is my first web page.</p>
  <button>Click me</button>
</body>
</html>
```
Save this as `index.html` and open it in a browser to see your page.
more: Common tags: `<h1>` to `<h6>` for headings, `<p>` for paragraphs, `<a href="...">` for links, `<img src="...">` for pictures, `<ul>` and `<li>` for lists, and `<div>` to group things. HTML makes the structure, CSS makes it look nice, and JavaScript makes it do things.

### CSS
q: what is css | how do i style a website | css basics | how do i change colors in css | how to center something | css example
CSS changes how a web page looks: colors, sizes, fonts and layout.
```html
<style>
  body { background: #111; color: white; font-family: sans-serif; }
  h1 { color: red; text-align: center; }
  button { padding: 12px 20px; border-radius: 8px; border: none; }
</style>
```
To center something in the middle of the page, use flexbox:
```css
body { display: flex; justify-content: center; align-items: center; min-height: 100vh; }
```

### JavaScript in a web page
q: how do i add javascript to html | script tag | how to make a button do something | dom | how do i change text with javascript | onclick
Put JavaScript in a `<script>` tag. Find elements with `document.querySelector` and react to clicks with `addEventListener`.
```html
<button id="btn">Click me</button>
<p id="out">0 clicks</p>
<script>
  let clicks = 0;
  document.querySelector("#btn").addEventListener("click", () => {
    clicks++;
    document.querySelector("#out").textContent = clicks + " clicks";
  });
</script>
```

### Canvas drawing
q: what is canvas | how do i draw in javascript | html canvas | draw a rectangle | draw a circle | how to draw shapes
The `<canvas>` element is a drawing board for games. You draw on it with its 2D context.
```html
<canvas id="c" width="400" height="300"></canvas>
<script>
  const ctx = document.querySelector("#c").getContext("2d");
  ctx.fillStyle = "red";
  ctx.fillRect(50, 50, 100, 60);        // a rectangle
  ctx.beginPath();
  ctx.arc(250, 150, 40, 0, Math.PI * 2); // a circle
  ctx.fillStyle = "gold";
  ctx.fill();
</script>
```
Positions start at the top-left corner: `x` grows to the right and `y` grows downward.

### The game loop
q: what is a game loop | how do games work | requestanimationframe | how do i animate | how do i make things move | how to make an animation
Every game runs a loop many times a second: update the game, then draw it. `requestAnimationFrame` runs your loop about 60 times a second, in step with the screen.
```js
let x = 0;
let last = performance.now();
function loop(now) {
  const dt = (now - last) / 1000; // seconds since the last frame
  last = now;
  x += 120 * dt;                  // move 120 pixels per second
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillRect(x, 100, 40, 40);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
```
more: Multiplying speeds by `dt` (delta time) makes the game run at the same speed on fast and slow screens. Keep `dt` small, for example `Math.min(dt, 0.05)`, so a pause doesn't make things jump.

### Keyboard controls
q: how do i use the keyboard | keyboard input | arrow keys in javascript | how do i move a player with keys | keydown | wasd controls
Remember which keys are held down, then move the player in the game loop.
```js
const keys = {};
addEventListener("keydown", (e) => { keys[e.key] = true; });
addEventListener("keyup", (e) => { keys[e.key] = false; });

function update(dt) {
  if (keys["ArrowLeft"] || keys["a"]) player.x -= 200 * dt;
  if (keys["ArrowRight"] || keys["d"]) player.x += 200 * dt;
}
```
Call `e.preventDefault()` for the arrow keys and Space so the page doesn't scroll while you play.

### Touch controls
q: how do i make touch controls | mobile controls | how to make a game work on phones | touch events | tap to jump
Phones have no keyboard, so listen for touches. Pointer events work for both the mouse and touch.
```js
canvas.addEventListener("pointerdown", (e) => {
  const r = canvas.getBoundingClientRect();
  const x = e.clientX - r.left;
  if (x < r.width / 2) keys["ArrowLeft"] = true;
  else keys["ArrowRight"] = true;
});
canvas.addEventListener("pointerup", () => {
  keys["ArrowLeft"] = keys["ArrowRight"] = false;
});
```
Add `touch-action: none` to the canvas in CSS so the page doesn't scroll or zoom while you play.

### Collision detection
q: what is collision detection | how do i check if two things touch | collision in games | rectangle collision | circle collision | how to detect hits
Collision detection checks if two things in a game touch. For rectangles, check that they overlap on both the x and the y axis.
```js
function hits(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x &&
         a.y < b.y + b.h && a.y + a.h > b.y;
}
```
For circles, check whether the distance between the centers is smaller than the two radii added together.
```js
function circlesHit(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r;
}
```

### Gravity and jumping
q: how do i make gravity | how to make a player jump | jumping in games | platformer physics | how does gravity work in games
Give the player a vertical speed. Gravity adds to it every frame, and a jump sets it to a negative number (up).
```js
const GRAVITY = 1800;
const JUMP = -650;
function update(dt) {
  player.vy += GRAVITY * dt;
  player.y += player.vy * dt;
  if (player.y > groundY) {   // landed
    player.y = groundY;
    player.vy = 0;
    player.onGround = true;
  }
  if (keys[" "] && player.onGround) {
    player.vy = JUMP;
    player.onGround = false;
  }
}
```
more: Games feel better with a little help: let the player jump a moment after walking off a ledge (coyote time) and remember a jump pressed just before landing (jump buffering). Making the jump shorter when the button is let go early gives players control.

### Score and high score
q: how do i make a score | how do i save a high score | localstorage | how to save data in the browser | save game progress
Keep the score in a variable and draw it each frame. Save the best score with `localStorage`, so it's still there next time.
```js
let score = 0;
let best = Number(localStorage.getItem("best")) || 0;

function gameOver() {
  if (score > best) {
    best = score;
    localStorage.setItem("best", best);
  }
}
ctx.fillText("Score: " + score + "  Best: " + best, 10, 20);
```

### Sound effects
q: how do i add sound to a game | sound effects in javascript | web audio | how to play a sound | make a beep sound
The Web Audio API can make sounds with code, without any files.
```js
const audio = new AudioContext();
function beep(freq = 440, time = 0.1) {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.2, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + time);
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + time);
}
```
Browsers only allow sound after the player clicks or presses a key, so start the audio on the first click (`audio.resume()`).

### Images and sprites
q: how do i add images to a game | what is a sprite | draw an image on canvas | sprite sheet | how to use pictures in a game
A sprite is a picture of a character or object in a game. Load it as an image and draw it with `drawImage`.
```js
const hero = new Image();
hero.src = "hero.png";
function draw() {
  ctx.drawImage(hero, player.x, player.y, 48, 48);
}
```
A sprite sheet holds many frames in one picture. Draw one frame at a time, and change the frame to animate.

### Game states
q: how do i make a start menu | game over screen | game states | how to restart a game | pause a game | title screen
Most games have states like a menu, playing, paused and game over. Keep the state in a variable and update and draw only what fits it.
```js
let state = "menu";
function update(dt) {
  if (state === "playing") updateGame(dt);
}
function draw() {
  if (state === "menu") drawText("Press Space to start");
  if (state === "playing") drawGame();
  if (state === "over") drawText("Game over! Press Space");
}
addEventListener("keydown", (e) => {
  if (e.key === " " && state !== "playing") { resetGame(); state = "playing"; }
});
```

### Enemies that chase you
q: how do i make enemies follow the player | enemy ai | make an enemy chase | how do enemies move | simple game ai
To make an enemy chase the player, find the direction from the enemy to the player and move a little along it each frame.
```js
function chase(enemy, player, dt) {
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const dist = Math.hypot(dx, dy) || 1;
  enemy.x += (dx / dist) * enemy.speed * dt;
  enemy.y += (dy / dist) * enemy.speed * dt;
}
```
more: For more interesting enemies, mix behaviors: patrol back and forth until the player comes close, then chase; or keep a distance and shoot. Give enemies a short pause before they attack, so players can react.

### Spawning enemies and difficulty
q: how do i spawn enemies | make the game harder over time | difficulty levels | how to add waves of enemies | levels in a game
Use a timer to add enemies every few seconds, and make the time shorter as the score grows, so the game slowly gets harder.
```js
let spawnTimer = 0;
function update(dt) {
  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    enemies.push({ x: canvas.width, y: Math.random() * canvas.height, w: 30, h: 30 });
    spawnTimer = Math.max(0.4, 2 - score / 500);
  }
}
```

### Particles
q: how do i make particles | explosion effect | how to make sparks | particle system | cool effects in games
Particles are many tiny pieces that fly out and fade, like sparks or smoke. Each one has a position, a speed and a life.
```js
const particles = [];
function burst(x, y, color) {
  for (let i = 0; i < 20; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 50 + Math.random() * 200;
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, color });
  }
}
function updateParticles(dt) {
  for (const p of particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * 1.5;
  }
  for (let i = particles.length - 1; i >= 0; i--) if (particles[i].life <= 0) particles.splice(i, 1);
}
```
Draw each particle with `ctx.globalAlpha = p.life` so it fades away.

### Screen shake
q: how do i make the screen shake | screen shake effect | camera shake
Move the whole drawing a little in a random direction for a short time after a hit or a crash.
```js
let shake = 0;
function draw() {
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  drawGame();
  ctx.restore();
  shake = Math.max(0, shake - 0.8);
}
// on a crash: shake = 12;
```

### Scrolling camera
q: how do i make the camera follow the player | scrolling background | side scrolling | camera in a 2d game
Keep a camera position that follows the player, and draw everything shifted by it.
```js
camera.x += (player.x - canvas.width / 2 - camera.x) * 0.1; // smooth follow
ctx.save();
ctx.translate(-camera.x, 0);
drawWorld();
ctx.restore();
```

### Making a platformer
q: how do i make a platformer | make a mario game | jump and run game | platform game tutorial | how to make a platformer in javascript
A platformer needs a player with gravity and jumping, platforms to stand on, and something to collect or avoid. Each frame: read the keys, add gravity, move the player, then push the player out of any platform they hit.
```js
const platforms = [{ x: 0, y: 380, w: 800, h: 20 }, { x: 300, y: 280, w: 120, h: 16 }];
for (const p of platforms) {
  if (hits(player, p) && player.vy >= 0) {
    player.y = p.y - player.h;
    player.vy = 0;
    player.onGround = true;
  }
}
```
Add coins to collect, enemies to jump on, and a flag at the end of each level. With MEGAcode, I can build a whole platformer for you.

### Making a racing game
q: how do i make a racing game | car game tutorial | how to make a car move | top down racing | how do i code a car
A simple racing game moves a car along a road while other cars come toward you. The car turns left and right with the keys, and speeds up with up.
```js
const car = { x: 200, y: 400, speed: 0 };
function update(dt) {
  if (keys["ArrowUp"]) car.speed = Math.min(car.speed + 300 * dt, 600);
  else car.speed = Math.max(car.speed - 200 * dt, 0);
  if (keys["ArrowLeft"]) car.x -= 250 * dt;
  if (keys["ArrowRight"]) car.x += 250 * dt;
  roadOffset = (roadOffset + car.speed * dt) % 80; // moving road stripes
}
```
more: For a real driving feel, give the car an angle and steer it, slow it down on grass, and add drifting by letting the car slide a little sideways. For 3D racing in the browser, use Three.js. With MEGAcode, I can build a complete racing game.

### Making a snake game
q: how do i make snake | snake game tutorial | how does a snake game work | code snake in javascript
Snake moves on a grid. The snake is a list of squares: each step, add a new head in the moving direction and remove the tail, unless it just ate food.
```js
let snake = [{ x: 5, y: 5 }];
let dir = { x: 1, y: 0 };
function step() {
  const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
  snake.unshift(head);
  if (head.x === food.x && head.y === food.y) placeFood();
  else snake.pop();
}
setInterval(step, 120);
```
The game ends when the head hits a wall or the snake's own body.

### 3D games with Three.js
q: how do i make a 3d game | what is three.js | 3d in javascript | webgl | make a 3d game in the browser
Three.js is a JavaScript library for 3D in the browser. You make a scene, a camera and a renderer, add objects with a shape (geometry) and a look (material), and draw it every frame.
```html
<script type="module">
import * as THREE from "https://unpkg.com/three@0.160.0/build/three.module.js";
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 100);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);
const cube = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ color: "red" }));
scene.add(cube, new THREE.HemisphereLight("white", "gray", 2));
camera.position.z = 3;
renderer.setAnimationLoop(() => { cube.rotation.y += 0.01; renderer.render(scene, camera); });
</script>
```
This shows a spinning red cube. It needs the internet to load Three.js.

### What is an API
q: what is an api | how do apis work | what does api mean | fetch data from the internet | how do i use fetch
An API is a way for programs to talk to each other. A weather app asks a weather API for today's weather and gets the answer back, often as JSON. In JavaScript, use `fetch`.
```js
const res = await fetch("https://api.example.com/weather?city=Paris");
const data = await res.json();
console.log(data.temperature);
```
Many APIs need a key. Keep keys secret: never put them in code that others can see.

### Async and await
q: what is async | what does await do | what is a promise | async javascript
Some things take time, like loading data from the internet. A promise is a value that arrives later. Inside an `async` function, `await` waits for it without freezing the page.
```js
async function loadUser() {
  const res = await fetch("/user.json");
  const user = await res.json();
  console.log("Hi " + user.name);
}
```

### Python basics
q: what is python | python basics | teach me python | how do i start with python | what can python do
Python is a programming language that's easy to read. It's used for learning, science, AI, websites and small tools. Lines inside an `if`, a loop or a function are indented with 4 spaces.
```python
name = input("What's your name? ")
print("Hi " + name + "!")
for i in range(3):
    print("Python is fun!")
```
more: To start, install Python from python.org, or try it in the browser at sites like replit.com. Make small programs: a quiz, a dice roller, a number guessing game. Then try `turtle` for drawing and `pygame` for games.

### Python input and a guessing game
q: how do i get input in python | number guessing game | make a game in python | input in python
`input()` asks the player to type something. It gives back text, so use `int()` to turn it into a number.
```python
import random
secret = random.randint(1, 10)
guess = 0
while guess != secret:
    guess = int(input("Guess a number from 1 to 10: "))
    if guess < secret:
        print("Higher!")
    elif guess > secret:
        print("Lower!")
print("You got it!")
```

### Python turtle
q: what is turtle in python | python turtle drawing | draw with python | turtle graphics
Turtle is a Python tool that draws with a little moving pen.
```python
import turtle
t = turtle.Turtle()
t.color("red")
for i in range(5):
    t.forward(100)
    t.right(144)
turtle.done()
```
This draws a red star.

### Pygame
q: what is pygame | make a game in python with pygame | pygame tutorial | python game library
Pygame is a Python library for making 2D games. Install it with `pip install pygame`.
```python
import pygame
pygame.init()
screen = pygame.display.set_mode((640, 480))
clock = pygame.time.Clock()
x = 100
running = True
while running:
    for event in pygame.event.get():
        if event.type == pygame.QUIT:
            running = False
    keys = pygame.key.get_pressed()
    if keys[pygame.K_RIGHT]:
        x += 5
    screen.fill((20, 20, 30))
    pygame.draw.rect(screen, (230, 30, 50), (x, 200, 50, 50))
    pygame.display.flip()
    clock.tick(60)
pygame.quit()
```

### Git
q: what is git | how does git work | git basics | what is a commit | version control | how do i use git
Git keeps the history of your code. Each save point is called a commit, so you can always go back if something breaks.
```bash
git init
git add .
git commit -m "First version of my game"
```
`git status` shows what changed, and `git log` shows your commits.

### GitHub
q: what is github | how do i use github | what is a repository | github basics | how to upload code to github | what is a repo
GitHub is a website that stores Git projects online, called repositories (repos). You can share your code, work with friends, and put websites online for free. Connecting GitHub in Amboola unlocks MEGAcode.
```bash
git remote add origin https://github.com/your-name/my-game.git
git push -u origin main
```
more: On GitHub you can also make a repository right on the website, then press Add file, Upload files to add your game without any commands. Pull requests let others suggest changes, and Issues are a to-do list for your project.

### GitHub Pages
q: how do i put my game online | github pages | how to host a website for free | publish my website | share my game online
GitHub Pages puts a website online for free. 1. Make a repository on GitHub. 2. Upload your game as `index.html`. 3. Open Settings, Pages, and pick the main branch. After a minute, your game is online at `https://your-name.github.io/repository-name/`. Share that link with friends!

### VS Code
q: what is vs code | what editor should i use | best code editor | visual studio code | where do i write code
Visual Studio Code (VS Code) is a free code editor from Microsoft. It colors your code, finds mistakes, and has a terminal built in. Install the Live Server extension to see your web page update every time you save.

### The terminal
q: what is the terminal | command line | how do i use the terminal | what is cmd | basic terminal commands
The terminal lets you control the computer by typing commands. A few useful ones: `cd folder` goes into a folder, `ls` (or `dir` on Windows) lists files, `mkdir name` makes a folder, and `python file.py` runs a Python program.

### Unity
q: what is unity | how do i make a game in unity | unity basics | unity c# | learn unity
Unity is a game engine for 2D and 3D games on PC, phones and consoles. You build scenes with objects, and add C# scripts to make them do things.
```csharp
using UnityEngine;

public class PlayerMove : MonoBehaviour
{
    public float speed = 5f;

    void Update()
    {
        float x = Input.GetAxis("Horizontal");
        float z = Input.GetAxis("Vertical");
        transform.Translate(new Vector3(x, 0, z) * speed * Time.deltaTime);
    }
}
```
Put this script on a cube and it moves with the arrow keys.

### C#
q: what is c# | c sharp | learn c# | c# basics
C# is a programming language made by Microsoft. It's used for Unity games, Windows apps and websites. It looks a bit like JavaScript, but each variable has a type.
```csharp
int score = 10;
string name = "Alex";
if (score > 5)
{
    Console.WriteLine(name + " is winning!");
}
```

### Unreal Engine
q: what is unreal engine | how do i make a game in unreal | unreal engine basics | blueprints | unreal engine 5 | learn unreal
Unreal Engine is a powerful game engine for realistic 3D games, made by Epic Games (they also make Fortnite). You can make games with Blueprints, a visual way to code by connecting boxes, or with C++. It's free to start.
more: A good first project: 1. Install the Epic Games Launcher and Unreal Engine 5. 2. Start from the Third Person template. 3. Add objects from the Content Browser. 4. Open the Level Blueprint and connect an "On Begin Overlap" event to "Print String" to react when the player touches something. Unreal needs a strong computer with a good graphics card.

### Unreal C++
q: c++ in unreal | unreal c++ | how to code in unreal with c++
In Unreal you can write C++ classes. An Actor's `Tick` function runs every frame.
```cpp
void ARotatingCoin::Tick(float DeltaTime)
{
    Super::Tick(DeltaTime);
    AddActorLocalRotation(FRotator(0.f, 90.f * DeltaTime, 0.f));
}
```
This makes a coin spin 90 degrees per second.

### C++
q: what is c++ | learn c++ | c++ basics | is c++ hard
C++ is a fast and powerful language used for game engines like Unreal, for consoles and for programs that need speed. It's harder than Python or JavaScript, because you manage more details yourself.
```cpp
#include <iostream>
int main() {
    int lives = 3;
    std::cout << "Lives: " << lives << std::endl;
    return 0;
}
```

### Godot
q: what is godot | how do i make a game in godot | gdscript | godot basics | learn godot
Godot is a free, open-source game engine for 2D and 3D games. It uses GDScript, a language that looks like Python.
```gdscript
extends CharacterBody2D

var speed = 300

func _physics_process(delta):
    var dir = Input.get_axis("ui_left", "ui_right")
    velocity.x = dir * speed
    move_and_slide()
```

### Roblox and Lua
q: how do i make a roblox game | roblox studio | lua | roblox scripting | learn lua | how to code in roblox
Roblox games are made in Roblox Studio with the Lua language. Scripts make parts do things.
```lua
local part = script.Parent
part.Touched:Connect(function(hit)
    local humanoid = hit.Parent:FindFirstChild("Humanoid")
    if humanoid then
        humanoid.Health = 0
    end
end)
```
This makes a lava block: touching it resets your character.

### Scratch
q: what is scratch | scratch coding | coding for kids | is scratch good for beginners
Scratch is a free coding tool from MIT where you snap colorful blocks together instead of typing. It's a great way to learn the ideas of coding, like loops and if statements, by making games and animations. Try it at scratch.mit.edu.

### Blender
q: what is blender | how do i use blender | blender basics | 3d modeling | make 3d models | learn blender
Blender is a free program for making 3D models, animations and even movies. You start with shapes like a cube, then move, scale and shape them. G moves, R rotates, S scales, and Tab switches to Edit mode to shape the points (vertices).
more: A first project: model a simple car or a low-poly tree, add materials for color, add a light and a camera, then press F12 to render a picture. To use your model in a game, export it with File, Export, glTF 2.0 (.glb). Three.js, Unity, Unreal and Godot can all load it.

### Blender Python
q: blender python | scripting in blender | blender scripts | bpy
Blender can be controlled with Python, using the `bpy` module. Open the Scripting tab and try:
```python
import bpy
for i in range(5):
    bpy.ops.mesh.primitive_cube_add(location=(i * 3, 0, 0))
```
This adds five cubes in a row.

### 3D models in games
q: how do i put a 3d model in my game | gltf | glb file | load a model in three.js | export from blender
The best format for 3D models on the web is glTF (`.glb`). Export it from Blender, then load it in Three.js:
```js
import { GLTFLoader } from "https://unpkg.com/three@0.160.0/examples/jsm/loaders/GLTFLoader.js";
new GLTFLoader().load("car.glb", (gltf) => scene.add(gltf.scene));
```

### Java
q: what is java | learn java | java basics | is java the same as javascript
Java is a programming language used for Android apps, big company programs and the original Minecraft. It's not the same as JavaScript, even though the names sound alike.
```java
public class Main {
    public static void main(String[] args) {
        System.out.println("Hello from Java!");
    }
}
```

### SQL and databases
q: what is sql | what is a database | sql basics | how do databases work
A database stores lots of data in tables, like a big spreadsheet. SQL is the language to ask it questions.
```sql
SELECT name, score FROM players WHERE score > 100 ORDER BY score DESC;
```
This finds every player with more than 100 points, best first.

### Responsive design
q: how do i make my website work on phones | responsive design | mobile friendly website | viewport
Add the viewport tag so phones show your page at the right size, and use flexible sizes.
```html
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  img { max-width: 100%; }
  @media (max-width: 600px) { h1 { font-size: 24px; } }
</style>
```

### A to-do list app
q: how do i make a to do list | to do app | todo list in javascript | make an app that saves tasks
A to-do app keeps tasks in an array, draws them as a list, and saves them with `localStorage`.
```html
<input id="task" placeholder="New task"><button id="add">Add</button>
<ul id="list"></ul>
<script>
  let tasks = JSON.parse(localStorage.getItem("tasks") || "[]");
  function show() {
    document.querySelector("#list").innerHTML = tasks.map((t) => `<li>${t}</li>`).join("");
    localStorage.setItem("tasks", JSON.stringify(tasks));
  }
  document.querySelector("#add").onclick = () => {
    const box = document.querySelector("#task");
    if (box.value.trim()) tasks.push(box.value.trim());
    box.value = "";
    show();
  };
  show();
</script>
```

### What is AI
q: what is ai | what is artificial intelligence | what is machine learning | how does ai work | what is a neural network
AI (artificial intelligence) means computers doing things that need intelligence, like understanding language or recognizing pictures. Most AI today is machine learning: instead of writing every rule, we show the computer lots of examples and it learns the patterns. A neural network is a big set of numbers (parameters) that gets adjusted a little after each example until it gives good answers.
more: Language AIs like me are trained to guess the next word in a text. Doing that billions of times teaches the model grammar, facts and how to answer questions. I'm a small one, trained from zero by the Amboola team. Big ones like ChatGPT and Claude have hundreds of billions of parameters and were trained on huge computers.

### What is a transformer
q: what is a transformer | how do transformers work | what is attention in ai | what is gpt | what does gpt mean | what is an llm | large language model
A transformer is the kind of neural network behind most language AIs, including me. It reads text as tokens (small pieces of words). Its attention layers let each word look at the other words, to understand what they mean together. Then it guesses the most likely next token, adds it, and repeats, which is how it writes. GPT means Generative Pre-trained Transformer, and an LLM is a large language model.

### How to train your own AI
q: how do i train my own ai | how to make an ai | can i make my own ai model | how do you train a model | build an ai from scratch
To train a small AI from zero: 1. Collect lots of text. 2. Make a tokenizer that splits text into pieces. 3. Build a transformer with random numbers. 4. Show it the text again and again, adjusting the numbers so it guesses the next piece better (with a library like PyTorch). 5. Test it and keep the best version. That's exactly how Amboola 1.3 and 1.5 were made.
more: Small models can be trained on a normal computer in a few hours. Big ones like ChatGPT need thousands of special chips for months. Start with a tiny model on simple text, like short stories, and watch it learn to write.
"""
