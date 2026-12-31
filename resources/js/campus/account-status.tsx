import { Badge } from '@/components/ui/badge';

export function AccountStatus({ active }: { active: boolean }) {
    return (
        <Badge className={active ? 'status' : 'status inactive'}>
            {active ? 'Active' : 'Inactive'}
        </Badge>
    );
}
