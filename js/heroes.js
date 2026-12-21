// Колода для «Покажи героя». Список легко дополнять:
//  - свой нарисованный герой: { id: 'код', name: 'Имя', art: 'ключ из hero-art.js' }
//  - герой-эмодзи:            { id: 'код', name: 'Имя', icon: '🦸', color: '#цвет' }
// Ещё героев с картинками взрослый может загрузить прямо в игре (кнопка «Свой герой»).
export const HEROES = [
  { id: 'iskron', name: 'Искрон', art: 'iskron', power: 'огонь' },
  { id: 'kvarts', name: 'Кварц', art: 'kvarts', power: 'кристаллы' },
  { id: 'bitseps', name: 'Бицепс', art: 'bitseps', power: 'сила' },
  { id: 'astropes', name: 'Астропёс', art: 'astropes', power: 'космический пёс' },
  { id: 'zheleyka', name: 'Желейка', art: 'zheleyka', power: 'желе' },
  { id: 'voltik', name: 'Вольтик', art: 'voltik', power: 'молния' },
  { id: 'plazmoid', name: 'Плазмоид', art: 'plazmoid', power: 'плазма' },
  { id: 'spider', icon: '🕷️', name: 'Человек-паук', color: '#e53935' },
  { id: 'bat', icon: '🦇', name: 'Бэтмен', color: '#37474f' },
  { id: 'super', icon: '🦸‍♂️', name: 'Супермен', color: '#1e88e5' },
  { id: 'hulk', icon: '💚', name: 'Халк', color: '#43a047' },
  { id: 'iron', icon: '🤖', name: 'Железный человек', color: '#c62828' },
  { id: 'cap', icon: '🛡️', name: 'Капитан Америка', color: '#1565c0' },
  { id: 'thor', icon: '🔨', name: 'Тор', color: '#546e7a' },
  { id: 'flash', icon: '⚡', name: 'Флэш', color: '#f9a825' },
  { id: 'wonder', icon: '🦸‍♀️', name: 'Чудо-женщина', color: '#ad1457' },
  { id: 'panther', icon: '🐆', name: 'Чёрная пантера', color: '#4a148c' },
  { id: 'aqua', icon: '🔱', name: 'Аквамен', color: '#00897b' },
  { id: 'ant', icon: '🐜', name: 'Человек-муравей', color: '#d84315' },
  { id: 'hawk', icon: '🏹', name: 'Соколиный глаз', color: '#6a1b9a' },
  { id: 'strange', icon: '🧙', name: 'Доктор Стрэндж', color: '#ef6c00' },
  { id: 'groot', icon: '🌳', name: 'Грут', color: '#6d4c41' },
  { id: 'rocket', icon: '🦝', name: 'Енот Ракета', color: '#8d6e63' },
];
