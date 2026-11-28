// A name HR gave something, in the middle of a sentence: "Passport copy" reads "passport copy", while "National ID" and
// "ID card" keep their capitals. Only the first letter of a plain first word comes down.
export const inSentence = (name: string) => (/^\p{Lu}[^\p{Lu}\s]*(\s|$)/u.test(name) ? name.charAt(0).toLowerCase() + name.slice(1) : name);

export const plural = (count: number, word: string, pluralWord = `${word}s`) => `${count} ${count === 1 ? word : pluralWord}`;
