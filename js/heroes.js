// Колода для «Покажи героя». Чтобы добавить героя, положите картинку в img/heroes/
// (квадратная, прозрачный или белый фон) и допишите строку: { id: 'код', name: 'Имя', img: 'img/heroes/код.webp' }.
// Ещё героев взрослый может загрузить прямо в игре (кнопка «Свой герой»).
const P = (id) => `img/heroes/${id}.webp`;
export const HEROES = [
  // Бен 10
  { id: 'fire', name: 'Огненный человек', img: P('fire') },
  { id: 'diamond', name: 'Алмазный человек', img: P('diamond') },
  { id: 'strong', name: 'Силач', img: P('strong') },
  { id: 'dog', name: 'Космический пёс', img: P('dog') },
  { id: 'humanoid', name: 'Гуманоид', img: P('humanoid') },
  { id: 'lightning', name: 'Молния', img: P('lightning') },
  { id: 'plasma', name: 'Плазма', img: P('plasma') },
  { id: 'vilgax', name: 'Вилгакс', img: P('vilgax') },
  // Супергерои
  { id: 'hulk', name: 'Халк', img: P('hulk') },
  { id: 'spider', name: 'Человек-паук', img: P('spider') },
  { id: 'wolverine', name: 'Росомаха', img: P('wolverine') },
  { id: 'ironman', name: 'Железный человек', img: P('ironman') },
  { id: 'thor', name: 'Тор', img: P('thor') },
  { id: 'wonder', name: 'Чудо-женщина', img: P('wonder') },
  { id: 'venom', name: 'Веном', img: P('venom') },
  { id: 'aqua', name: 'Аквамен', img: P('aqua') },
  { id: 'cap', name: 'Капитан Америка', img: P('cap') },
  { id: 'superman', name: 'Супермен', img: P('superman') },
];
