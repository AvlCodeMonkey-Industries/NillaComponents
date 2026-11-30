/**
 * Makes a random ID in UUID format. `crypto.randomUUID` is only available on HTTPS pages and localhost, so other pages
 * build the same kind of ID from `crypto.getRandomValues`, which works everywhere.
 * @returns {string} Version 4 UUID.
 */
export default function randomId() {
    if (crypto.randomUUID) {
        return crypto.randomUUID();
    }

    const bytes = [...crypto.getRandomValues(new Uint8Array(16))];
    // the format fixes the version (4) and variant bits
    bytes[6] = (bytes[6] % 16) + 0x40;
    bytes[8] = (bytes[8] % 64) + 0x80;
    const hex = bytes.map(x => x.toString(16).padStart(2, '0')).join('');
    return hex.replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
}
