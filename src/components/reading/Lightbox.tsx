import type { ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { copy } from '../../config/site';
import { IconClose } from '../ui/Icons';

interface Props {
  src?: string;
  alt: string;
  triggerClassName: string;
  children: ReactNode;
}

/** 缩略图留在正文里，放大层挂到 body，关闭后焦点回到对应的缩略图。 */
export function Lightbox({ src, alt, triggerClassName, children }: Props) {
  return (
    <Dialog.Root>
      <Dialog.Trigger className={triggerClassName} aria-label={copy.zoomAlt} disabled={!src}>
        {children}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="lightbox">
          <Dialog.Content aria-modal="true" aria-describedby={undefined}>
            <Dialog.Title className="sr-only">{alt || copy.zoomAlt}</Dialog.Title>
            <Dialog.Close className="lightbox__close" aria-label={copy.close}>
              <IconClose size={20} />
            </Dialog.Close>
            <img className="lightbox__img" src={src} alt={alt} />
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
