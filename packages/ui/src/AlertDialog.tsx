import { Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import { Button } from "./Button";

interface AlertDialogProps {
  title: string;
  message: string;
  onClose: () => void;
}

export const AlertDialog = ({ title, message, onClose }: AlertDialogProps) => (
  <ModalOverlay
    className="az-modal-overlay"
    isOpen
    isDismissable
    onOpenChange={(isOpen) => !isOpen && onClose()}
  >
    <Modal className="az-modal">
      <Dialog className="az-dialog" role="alertdialog">
        <Heading slot="title">{title}</Heading>
        <p>{message}</p>
        <div className="az-dialog-actions">
          <Button variant="primary" onPress={onClose} autoFocus>
            OK
          </Button>
        </div>
      </Dialog>
    </Modal>
  </ModalOverlay>
);
