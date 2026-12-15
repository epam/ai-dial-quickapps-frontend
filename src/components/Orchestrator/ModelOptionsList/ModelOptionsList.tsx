import { AddOnListItem, useListRemoveFocus } from '@epam/ai-dial-catalog';
import { FC, memo } from 'react';
import { useTranslation } from 'react-i18next';

import { ApplicationEditorI18nKeys } from '@/constants/translation-keys';
import { useDataContext } from '@/context/DataContext';
import { LoadStatus } from '@/types/load-status';
import { getEntityNameFromId } from '@/utils/api';
import { getEntityStatusMessage, getModelOptionStatus } from '@/utils/get-entity-status';
import { getLocalizedText } from '@/utils/get-localized-text';
import { renderEntityStatus } from '@/utils/render-entity-status';
import { resolveIconUrl } from '@/utils/resolve-icon-url';

export interface ModelOptionsListProps {
  value: string[];
  toolSupportingModelIds?: string[];
  onRemove: (id: string) => void;
}

// No details popup (design Non-Goals): the row has nothing to open, only to show and remove.
const handleOpen = () => {};

/** The attached additional models of the Model options block. */
const ModelOptionsList: FC<ModelOptionsListProps> = ({
  value,
  toolSupportingModelIds,
  onRemove,
}) => {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? i18n.language;
  const { modelsMap, status } = useDataContext();
  const isCatalogReady = status === LoadStatus.Ready;
  // Removing a row moves focus to the list the same way the Skills row's remove does.
  const listRef = useListRemoveFocus<HTMLUListElement>(value.length);

  if (value.length === 0) return null;

  return (
    <ul ref={listRef} className="flex flex-col gap-2">
      {value.map((id) => {
        const model = modelsMap[id];
        const name = model
          ? getLocalizedText(model.name, language, model.id)
          : getEntityNameFromId(id);
        const isToolSupporting = !toolSupportingModelIds || toolSupportingModelIds.includes(id);
        const statusMessage = getEntityStatusMessage(
          getModelOptionStatus(model, isCatalogReady, isToolSupporting),
          t,
          t(ApplicationEditorI18nKeys.OrchestratorModel),
        );
        return (
          <li key={id}>
            <AddOnListItem
              name={name}
              version={model?.version}
              iconUrl={model?.iconUrl ? resolveIconUrl(model.iconUrl) : undefined}
              description={renderEntityStatus(statusMessage)}
              labels={{
                remove: t(ApplicationEditorI18nKeys.OrchestratorModelOptionsRemove, { name }),
              }}
              onOpen={handleOpen}
              onRemove={() => onRemove(id)}
            />
          </li>
        );
      })}
    </ul>
  );
};

export default memo(ModelOptionsList);
