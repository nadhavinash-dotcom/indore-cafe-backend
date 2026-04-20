function isPlainObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date);
}

function serializeDoc(value) {
  if (Array.isArray(value)) {
    return value.map(serializeDoc);
  }

  if (!isPlainObject(value)) {
    return value;
  }

  const serialized = {};
  for (const [key, fieldValue] of Object.entries(value)) {
    if (key === '__v') continue;
    if (key === '_id') {
      serialized.id = String(fieldValue);
      continue;
    }
    serialized[key] = serializeDoc(fieldValue);
  }
  return serialized;
}

module.exports = { serializeDoc };
