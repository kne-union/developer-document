const normalizeText = value => (value == null ? '' : String(value));

const groupCodes = groups =>
  (Array.isArray(groups) ? groups : [])
    .map(group => (group && group.code != null ? String(group.code) : ''))
    .filter(Boolean)
    .sort();

// 发布快照只比较读者能看到的字段。正文把 null 和空字符串看成一样，分组只认 code。
const sameSnapshot = (draft, snapshot) => {
  if (!draft || !snapshot) {
    return false;
  }
  return (
    normalizeText(draft.name) === normalizeText(snapshot.name) &&
    normalizeText(draft.content) === normalizeText(snapshot.content) &&
    Boolean(draft.isPublic) === Boolean(snapshot.isPublic) &&
    groupCodes(draft.groups).join('\0') === groupCodes(snapshot.groups).join('\0')
  );
};

module.exports = { normalizeText, groupCodes, sameSnapshot };
