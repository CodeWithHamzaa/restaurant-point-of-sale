/** A slip takes a fraction of a second over USB or a network. An old serial cable carries about 960 bytes a second. */
export const limitFor = (bytes: number, serial: boolean): number => 20_000 + (serial ? (bytes / 960) * 1000 : 0)
