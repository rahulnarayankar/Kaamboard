function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function mentionedUserIds(
  body: string,
  members: { id: string; name: string }[],
  authorId: string,
) {
  const ids: string[] = [];
  let remaining = ` ${body} `;
  const sorted = [...members].sort((a, b) => b.name.length - a.name.length);

  for (const member of sorted) {
    const name = member.name.trim();

    if (!name) {
      continue;
    }

    const pattern = new RegExp(`(^|\\s)@${escapeRegExp(name)}(?=$|\\s|[.,!?;:])`, "i");

    if (!pattern.test(remaining)) {
      continue;
    }

    remaining = remaining.replace(pattern, "$1");

    if (member.id !== authorId) {
      ids.push(member.id);
    }
  }

  return ids;
}
