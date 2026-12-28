// A success message passed to the next page through navigation state, such as
// "Object created" after the new object form sends the user to the object.

import Alert from '@mui/material/Alert';
import { useLocation } from 'react-router';

export interface NoticeState {
  notice?: string;
}

export function Notice() {
  const { state } = useLocation() as { state: NoticeState | null };
  if (!state?.notice) {
    return null;
  }
  return (
    <Alert severity="success" role="status" sx={{ mb: 3 }}>
      {state.notice}
    </Alert>
  );
}
