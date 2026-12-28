// Asks before deleting, since deleting drops data for good (ADR-0054). With
// `confirmText`, the Delete button stays disabled until that text is typed.

import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import { type FormEvent, type ReactNode, useId, useState } from 'react';

interface ConfirmDeleteDialogProps {
  open: boolean;
  title: string;
  children: ReactNode;
  /** Text the user must type to enable Delete, such as the object's name. */
  confirmText?: string;
  pending?: boolean;
  error?: string | undefined;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDeleteDialog({
  open,
  title,
  children,
  confirmText,
  pending = false,
  error,
  onConfirm,
  onClose,
}: ConfirmDeleteDialogProps) {
  const id = useId();
  const [typed, setTyped] = useState('');
  const confirmed = confirmText === undefined || typed === confirmText;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (confirmed && !pending) {
      onConfirm();
    }
  };

  return (
    <Dialog
      open={open}
      onClose={pending ? undefined : onClose}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-description`}
      slotProps={{ transition: { onExited: () => setTyped('') } }}
    >
      <form onSubmit={submit} noValidate>
        <DialogTitle id={`${id}-title`}>{title}</DialogTitle>
        <DialogContent>
          <DialogContentText id={`${id}-description`}>{children}</DialogContentText>
          {confirmText !== undefined && (
            <TextField
              id={`${id}-confirm`}
              label={`Type "${confirmText}" to confirm`}
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              autoFocus
              fullWidth
              margin="normal"
              autoComplete="off"
              slotProps={{ htmlInput: { spellCheck: false, autoCapitalize: 'none' } }}
            />
          )}
          {error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {error}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={pending} autoFocus={confirmText === undefined}>
            Cancel
          </Button>
          <Button type="submit" color="error" variant="contained" disabled={!confirmed || pending}>
            {pending ? 'Deleting…' : 'Delete'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
