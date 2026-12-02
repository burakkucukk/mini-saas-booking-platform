const { normalizeMobile } = require('../src/utils/phone');

describe('normalizeMobile', () => {
  test.each([
    ['05321234567', '+905321234567'],
    ['+905321234567', '+905321234567'],
    ['0532 123 45 67', '+905321234567'],
    ['+90 (532) 123-45-67', '+905321234567'],
  ])('accepts %s', (input, expected) => expect(normalizeMobile(input)).toBe(expected));

  test.each(['123456478', '01234567890', '0532123456', '053212345678', '+90532123456', '+9053212345678', '02121234567', 'abc', '', null, undefined])(
    'rejects %p',
    (input) => expect(normalizeMobile(input)).toBeNull()
  );
});
