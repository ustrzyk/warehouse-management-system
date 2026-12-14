const uppercase = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const lowercase = 'abcdefghijkmnopqrstuvwxyz'
const digits = '23456789'
const special = '!@#$%&*+-_?'

const allCharacters =
  uppercase + lowercase + digits + special

function randomIndex(max: number): number {
  const values = new Uint32Array(1)

  const range = 0x100000000
  const limit = range - (range % max)

  do {
    crypto.getRandomValues(values)
  } while (values[0] >= limit)

  return values[0] % max
}

function randomCharacter(
  characters: string,
): string {
  return characters[randomIndex(characters.length)]
}

export function generateTemporaryPassword(
  length = 20,
): string {
  if (
    !Number.isInteger(length) ||
    length < 12 ||
    length > 128
  ) {
    throw new Error(
      'Nieprawidłowa długość hasła.',
    )
  }

  const characters = [
    randomCharacter(uppercase),
    randomCharacter(lowercase),
    randomCharacter(digits),
    randomCharacter(special),
  ]

  while (characters.length < length) {
    characters.push(
      randomCharacter(allCharacters),
    )
  }

  for (
    let index = characters.length - 1;
    index > 0;
    index -= 1
  ) {
    const other = randomIndex(index + 1)

    const current = characters[index]

    characters[index] = characters[other]
    characters[other] = current
  }

  return characters.join('')
}
