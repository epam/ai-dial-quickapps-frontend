import { FC, lazy, memo, Suspense, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ApplicationEditorI18nKeys, ButtonsI18nKeys } from '@/constants/translation-keys';
import {
  DIAL_ICON_SIZE,
  DIAL_KIT_ICON_STROKE,
  ElementSize,
  FormSection,
  FormSectionVariant,
  NeutralButton,
} from '@epam/ai-dial-ui-kit';
import { IconPlus } from '@tabler/icons-react';

// The rows come from the catalog bundle, so the list is a chunk of its own, loaded only once
// there is something to show.
const ModelOptionsList = lazy(
  () => import('@/components/Orchestrator/ModelOptionsList/ModelOptionsList'),
);

// The picker brings in the catalog list (ag-grid + @epam/ai-dial-catalog), so it loads on first
// open instead of with the editor.
const AddModelOptionsModal = lazy(async () => ({
  default: (await import('@/components/Orchestrator/AddModelOptionsModal/AddModelOptionsModal'))
    .AddModelOptionsModal,
}));

export interface ModelOptionsSectionProps {
  model: string;
  value: string[];
  toolSupportingModelIds?: string[];
  isDisabled?: boolean;
  onChange: (value: string[]) => void;
}

const ModelOptionsSection: FC<ModelOptionsSectionProps> = ({
  model,
  value,
  toolSupportingModelIds,
  isDisabled,
  onChange,
}) => {
  const { t } = useTranslation();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const handleRemove = useCallback(
    (idToRemove: string) => onChange(value.filter((id) => id !== idToRemove)),
    [onChange, value],
  );

  const handleCloseAddModal = useCallback(() => setIsAddModalOpen(false), []);

  const handleConfirmAddModal = useCallback(
    (ids: string[]) => {
      onChange(ids);
      setIsAddModalOpen(false);
    },
    [onChange],
  );

  return (
    <FormSection
      title={t(ApplicationEditorI18nKeys.OrchestratorModelOptions)}
      variant={FormSectionVariant.Caption}
      titleClassName="text-secondary"
      description={
        value.length === 0
          ? t(ApplicationEditorI18nKeys.OrchestratorModelOptionsDescription)
          : undefined
      }
      action={
        <NeutralButton
          size={ElementSize.Small}
          iconBefore={
            <IconPlus size={DIAL_ICON_SIZE.SM} stroke={DIAL_KIT_ICON_STROKE} aria-hidden="true" />
          }
          label={t(ButtonsI18nKeys.Add)}
          onClick={() => setIsAddModalOpen(true)}
          disabled={isDisabled}
        />
      }
    >
      {value.length > 0 && (
        <Suspense fallback={null}>
          <ModelOptionsList
            value={value}
            toolSupportingModelIds={toolSupportingModelIds}
            onRemove={handleRemove}
          />
        </Suspense>
      )}

      {isAddModalOpen && (
        <Suspense fallback={null}>
          <AddModelOptionsModal
            defaultModelId={model}
            value={value}
            onConfirm={handleConfirmAddModal}
            onClose={handleCloseAddModal}
          />
        </Suspense>
      )}
    </FormSection>
  );
};

export default memo(ModelOptionsSection);
