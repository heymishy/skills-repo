'use strict';

// gac-s1: the list of every gate and check (governance/check-list.json), and the rules that keep it honest.
// ADR-013: the list is read and checked here only; scripts and surfaces call this module.

// Validates the subset of JSON Schema that check-list.schema.json uses.
function validateNode(value, node, root, at, errors) {
  if (node.$ref) return validateNode(value, root.definitions[node.$ref.split('/').pop()], root, at, errors);
  const actual = Array.isArray(value) ? 'array' : Number.isInteger(value) ? 'integer' : value === null ? 'null' : typeof value;
  if (node.type && node.type !== actual) return errors.push(at + ': expected ' + node.type + ', got ' + actual);
  if (node.enum && !node.enum.includes(value)) errors.push(at + ': must be one of ' + node.enum.join(', '));
  if (actual === 'array' && node.items) value.forEach((item, i) => validateNode(item, node.items, root, at + '[' + i + ']', errors));
  if (actual === 'object') {
    (node.required || []).forEach((field) => {
      if (value[field] === undefined) errors.push(at + ': missing field "' + field + '"');
    });
    Object.keys(value).forEach((field) => {
      const child = node.properties && node.properties[field];
      if (child) validateNode(value[field], child, root, at + '.' + field, errors);
      else if (node.additionalProperties === false) errors.push(at + ': unknown field "' + field + '"');
    });
  }
}

function validateList(list, schema) {
  const errors = [];
  validateNode(list, schema, schema, 'list', errors);
  return errors;
}

module.exports = { validateList };
