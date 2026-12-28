// Expo CLI 0.22 supplies extract() either a file or the destination of
// stream.pipeline(). Keep the pipeline open until tar has written every entry.
const tar = require("tar");
function extract(options, files) {
  if (options.file) return tar.extract(options, files);
  return async input => {
    await tar.extract({ ...options, input }, files);
  };
}
module.exports = { extract };
