import { AddOnCatalogModal, type AddOnCatalogModalLabels } from '@epam/ai-dial-catalog';
import { CatalogEntityType } from '@epam/ai-dial-chat-shared';
import { FC, useMemo } from 'react';

import {
  ApplicationEditorI18nKeys,
  BasicI18nKeys,
  DeploymentSelectorI18nKeys,
} from '@/constants/translation-keys';
import { useDataContext } from '@/context/DataContext';
import { useCatalogPickerSharedProps } from '@/hooks/use-catalog-picker-shared-props';
import { useScopeLabels } from '@/hooks/use-scope-labels';
import { useTranslation } from 'react-i18next';
import { DialEntityType } from '@/types/dial-entities';
import { isHiddenDialFolderId } from '@/utils/api';
import { ADD_ON_LIST_PROPS } from '@/constants/catalog-picker';
import { mapModelToCatalogItem } from '@/utils/map-model-to-catalog-item';

export interface AddModelOptionsModalProps {
  /** The current default model id; excluded from the selectable rows. */
  defaultModelId: string;
  /** The attached model-option ids; checked when the popup opens. */
  value: string[];
  /** Called with the new `modelOptions` value when the user confirms with Add. */
  onConfirm: (ids: string[]) => void;
  onClose: () => void;
}

/** Model options picker: the models catalog with multi-selection, default model excluded. */
export const AddModelOptionsModal: FC<AddModelOptionsModalProps> = ({
  defaultModelId,
  value,
  onConfirm,
  onClose,
}) => {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? i18n.language;
  const { modelsWithFavorites: models, userBucket } = useDataContext();
  const scopeLabels = useScopeLabels();
  const { labels: sharedLabels, ...loadState } = useCatalogPickerSharedProps();

  const items = useMemo(
    () =>
      models
        .filter(
          (m) =>
            m.type === DialEntityType.Model &&
            !!m.features?.tools &&
            !isHiddenDialFolderId(m.id) &&
            m.id !== defaultModelId,
        )
        .map((m) => mapModelToCatalogItem(m, { language, userBucket, scopeLabels })),
    [models, language, userBucket, scopeLabels, defaultModelId],
  );

  const labels = useMemo<AddOnCatalogModalLabels>(
    () => ({
      ...sharedLabels,
      title: t(ApplicationEditorI18nKeys.OrchestratorModelOptionsAdd),
      catalog: t(ApplicationEditorI18nKeys.OrchestratorCatalogTitle),
      search: t(ApplicationEditorI18nKeys.OrchestratorSearchPlaceholder),
      loading: t(DeploymentSelectorI18nKeys.Loading),
      failedToLoad: t(DeploymentSelectorI18nKeys.Error),
      empty: t(BasicI18nKeys.NotAvailable),
      selectAll: t(ApplicationEditorI18nKeys.OrchestratorModelOptionsSelectAll),
      selectRow: (name) => t(ApplicationEditorI18nKeys.AddOnsSelect, { name }),
    }),
    [t, sharedLabels],
  );

  return (
    <AddOnCatalogModal
      type={CatalogEntityType.Model}
      items={items}
      attachedIds={value}
      labels={labels}
      {...loadState}
      listProps={ADD_ON_LIST_PROPS}
      onConfirm={onConfirm}
      onClose={onClose}
    />
  );
};
