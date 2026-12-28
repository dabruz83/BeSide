import { WrapConfigurator } from '@/components/configurator/WrapConfigurator';
import { Link, useParams } from 'react-router-dom';

export const ConfiguratorPage = () => (
  <div>
    <div className="bg-[#0D0D1A] px-4 py-2 border-b border-[#2A2A3E]">
      <Link to="/dashboard" className="inline-flex items-center text-sm font-medium text-[#E0B840] hover:text-white">← Dashboard</Link>
    </div>
    <WrapConfigurator />
  </div>
);

export const PublicConfiguratorPage = () => {
  const {token}=useParams();
  return <WrapConfigurator key={token} publicToken={token}/>;
};
export default ConfiguratorPage;
