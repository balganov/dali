// Слова для игры «Английский вдвоём». pic — эмодзи, img — картинка (если есть), ru — подсказка взрослому.
// Темы идут от самых простых. Для каждой темы есть фразы для задания «Собери фразу».
const A = (id) => `img/animals/${id}.webp`;

export const TOPICS = [
  {
    id: 'animals', icon: '🐱', title: 'Животные',
    words: [
      { en: 'cat', ru: 'кошка', img: A('cat') }, { en: 'dog', ru: 'собака', img: A('dog') },
      { en: 'cow', ru: 'корова', img: A('cow') }, { en: 'pig', ru: 'свинья', img: A('pig') },
      { en: 'horse', ru: 'лошадь', img: A('horse') }, { en: 'sheep', ru: 'овца', img: A('sheep') },
      { en: 'lion', ru: 'лев', img: A('lion') }, { en: 'elephant', ru: 'слон', img: A('elephant') },
      { en: 'monkey', ru: 'обезьяна', img: A('monkey') }, { en: 'frog', ru: 'лягушка', img: A('frog') },
      { en: 'rabbit', ru: 'кролик', img: A('rabbit') }, { en: 'bear', ru: 'медведь', img: A('bear') },
    ],
    phrase: (w) => [['I', '🙋'], ['see', '👀'], ['a', ''], [w.en, w]],
  },
  {
    id: 'colors', icon: '🎨', title: 'Цвета',
    words: [
      { en: 'red', ru: 'красный', color: '#e53935' }, { en: 'blue', ru: 'синий', color: '#1e63d6' },
      { en: 'green', ru: 'зелёный', color: '#43a047' }, { en: 'yellow', ru: 'жёлтый', color: '#fdd835' },
      { en: 'orange', ru: 'оранжевый', color: '#fb8c00' }, { en: 'pink', ru: 'розовый', color: '#f48fb1' },
      { en: 'purple', ru: 'фиолетовый', color: '#8e24aa' }, { en: 'black', ru: 'чёрный', color: '#222' },
      { en: 'white', ru: 'белый', color: '#fff' }, { en: 'brown', ru: 'коричневый', color: '#795548' },
    ],
    phrase: (w) => [['I', '🙋'], ['see', '👀'], ['a', ''], [w.en, w], ['ball', '⚽']],
  },
  {
    id: 'numbers', icon: '🔢', title: 'Числа',
    words: ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'].map((en, i) => (
      { en, ru: String(i + 1), num: i + 1 })),
    phrase: (w) => [['I', '🙋'], ['have', '🤲'], [w.en, w], [w.num === 1 ? 'apple' : 'apples', '🍎']],
  },
  {
    id: 'food', icon: '🍎', title: 'Еда',
    words: [
      { en: 'apple', ru: 'яблоко', pic: '🍎' }, { en: 'banana', ru: 'банан', pic: '🍌' },
      { en: 'milk', ru: 'молоко', pic: '🥛' }, { en: 'bread', ru: 'хлеб', pic: '🍞' },
      { en: 'egg', ru: 'яйцо', pic: '🥚' }, { en: 'cake', ru: 'торт', pic: '🍰' },
      { en: 'cheese', ru: 'сыр', pic: '🧀' }, { en: 'carrot', ru: 'морковка', pic: '🥕' },
      { en: 'pizza', ru: 'пицца', pic: '🍕' }, { en: 'water', ru: 'вода', pic: '💧' },
    ],
    phrase: (w) => [['I', '🙋'], ['like', '❤️'], [w.en, w]],
  },
  {
    id: 'family', icon: '👨‍👩‍👦', title: 'Семья',
    words: [
      { en: 'mom', ru: 'мама', pic: '👩' }, { en: 'dad', ru: 'папа', pic: '👨' },
      { en: 'baby', ru: 'малыш', pic: '👶' }, { en: 'boy', ru: 'мальчик', pic: '👦' },
      { en: 'girl', ru: 'девочка', pic: '👧' }, { en: 'grandma', ru: 'бабушка', pic: '👵' },
      { en: 'grandpa', ru: 'дедушка', pic: '👴' }, { en: 'friend', ru: 'друг', pic: '🧑‍🤝‍🧑' },
    ],
    phrase: (w) => [['This', '👉'], ['is', ''], ['my', '🙋'], [w.en, w]],
  },
  {
    id: 'body', icon: '👃', title: 'Тело',
    words: [
      { en: 'head', ru: 'голова', pic: '🙂' }, { en: 'eye', ru: 'глаз', pic: '👁️' },
      { en: 'nose', ru: 'нос', pic: '👃' }, { en: 'mouth', ru: 'рот', pic: '👄' },
      { en: 'ear', ru: 'ухо', pic: '👂' }, { en: 'hand', ru: 'рука', pic: '✋' },
      { en: 'foot', ru: 'нога', pic: '🦶' }, { en: 'tooth', ru: 'зуб', pic: '🦷' },
    ],
    phrase: (w) => [['This', '👉'], ['is', ''], ['my', '🙋'], [w.en, w]],
  },
  {
    id: 'things', icon: '⚽', title: 'Вещи',
    words: [
      { en: 'ball', ru: 'мяч', pic: '⚽' }, { en: 'car', ru: 'машина', pic: '🚗' },
      { en: 'book', ru: 'книга', pic: '📕' }, { en: 'bed', ru: 'кровать', pic: '🛏️' },
      { en: 'house', ru: 'дом', pic: '🏠' }, { en: 'sun', ru: 'солнце', pic: '☀️' },
      { en: 'tree', ru: 'дерево', pic: '🌳' }, { en: 'star', ru: 'звезда', pic: '⭐' },
      { en: 'cup', ru: 'чашка', pic: '☕' }, { en: 'chair', ru: 'стул', pic: '🪑' },
    ],
    phrase: (w) => [['I', '🙋'], ['have', '🤲'], ['a', ''], [w.en, w]],
  },
];
