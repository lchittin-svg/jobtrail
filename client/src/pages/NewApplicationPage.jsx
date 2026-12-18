import { useNavigate } from 'react-router-dom';
import { applicationsApi } from '../api/applications';
import ApplicationForm from '../components/ApplicationForm';

export default function NewApplicationPage() {
  const navigate = useNavigate();
  return (
    <>
      <h1>Add application</h1>
      <ApplicationForm
        submitLabel="Save application"
        onSubmit={async (values) => {
          const created = await applicationsApi.create(values);
          navigate(`/applications/${created.id}`);
        }}
        onCancel={() => navigate('/')}
      />
    </>
  );
}
