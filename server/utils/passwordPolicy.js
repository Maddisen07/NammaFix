const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,128}$/;
const PASSWORD_POLICY_MESSAGE =
  'Password must be at least 8 characters and include at least one letter and one number';

const isStrongPassword = (password) =>
  typeof password === 'string' && PASSWORD_REGEX.test(password);

module.exports = {
  PASSWORD_REGEX,
  PASSWORD_POLICY_MESSAGE,
  isStrongPassword,
};
