const raw = 'shahrohanshah777@gmail.com';
const match = raw.match(/^(?:"?(.+?)"?\s*)?<?([^\s<>]+@[^\s<>]+)>?$/);
console.log('match 1:', match[1]);
console.log('match 2:', match[2]);
