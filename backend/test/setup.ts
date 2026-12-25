/**
 * Loaded before every test file.
 *
 * The tests run on a fresh clone, with no `.env` to read, and must behave the
 * same on a machine that has one. Set here, these win over it.
 */
process.env.JWT_SECRET = 'only-for-tests'
