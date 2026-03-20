interface TopicDefinition {
  label: string;
  folder: string;
  aliases: string[];
}

const DEFAULT_TOPIC_MAP: TopicDefinition[] = [
  { label: 'Arrays', folder: 'arrays', aliases: ['array', 'arrays'] },
  {
    label: 'Dynamic Programming',
    folder: 'dynamic-programming',
    aliases: ['dp', 'dynamic programming'],
  },
  { label: 'Graphs', folder: 'graphs', aliases: ['graph', 'graphs'] },
  { label: 'Strings', folder: 'strings', aliases: ['string', 'strings'] },
  { label: 'Trees', folder: 'trees', aliases: ['tree', 'trees', 'binary tree'] },
];

export interface TopicInference {
  folder: string;
  topicLabel: string;
}

export const inferPrimaryTopic = (
  tags: string[],
  overrides: Record<string, string> = {},
): TopicInference | null => {
  for (const tag of tags) {
    const override = overrides[tag];
    if (override) {
      return { folder: override, topicLabel: tag };
    }

    for (const definition of DEFAULT_TOPIC_MAP) {
      if (definition.aliases.some((alias) => alias.toLowerCase() === tag.toLowerCase())) {
        return { folder: definition.folder, topicLabel: definition.label };
      }
    }
  }

  return null;
};

export const topicFolders = DEFAULT_TOPIC_MAP.map((item) => item.folder);
