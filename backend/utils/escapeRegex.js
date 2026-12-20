// Makes user text safe to use inside a search pattern
module.exports = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
