// Expo's own settings, plus the mark that lets Sentry turn a minified error back into our lines of code.
const { getSentryExpoConfig } = require("@sentry/react-native/metro");

module.exports = getSentryExpoConfig(__dirname);
