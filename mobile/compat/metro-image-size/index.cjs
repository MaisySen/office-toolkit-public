// Metro 0.81 calls image-size synchronously with either a filename or a buffer.
const { readFileSync } = require("node:fs");
const { imageSize } = require("image-size");
module.exports = input => imageSize(typeof input === "string" ? readFileSync(input) : input);
