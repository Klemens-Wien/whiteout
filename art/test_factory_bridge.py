import hashlib
import json
from pathlib import Path
import tempfile
import unittest

from factory_bridge import check_archive


class PublicationGateTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.release = Path(self.temporary.name)
        payload = b'reviewed model bytes'
        (self.release / 'model.glb').write_bytes(payload)
        files = [{'path': 'model.glb', 'bytes': len(payload), 'sha256': hashlib.sha256(payload).hexdigest()}]
        fingerprint = hashlib.sha256(json.dumps(files, sort_keys=True).encode()).hexdigest()
        self.manifest = {'files': files, 'fingerprint': fingerprint}
        self.review = {'decision': 'approve', 'fingerprint': fingerprint}
        (self.release / 'manifest.json').write_text(json.dumps(self.manifest))
        (self.release / 'review.json').write_text(json.dumps(self.review))

    def test_exact_reviewed_archive_passes(self):
        check_archive(self.release, self.manifest, self.review)

    def test_changed_model_bytes_block_publication(self):
        (self.release / 'model.glb').write_bytes(b'unreviewed model bytes')
        with self.assertRaisesRegex(ValueError, 'Release changed'):
            check_archive(self.release, self.manifest, self.review)

    def test_extra_file_blocks_publication(self):
        (self.release / 'extra.glb').write_bytes(b'unreviewed')
        with self.assertRaisesRegex(ValueError, 'file set'):
            check_archive(self.release, self.manifest, self.review)

    def test_rejected_review_blocks_publication(self):
        self.review['decision'] = 'reject'
        with self.assertRaisesRegex(ValueError, 'visual approval'):
            check_archive(self.release, self.manifest, self.review)

    def test_wrong_review_fingerprint_blocks_publication(self):
        self.review['fingerprint'] = 'old candidate'
        with self.assertRaisesRegex(ValueError, 'visual approval'):
            check_archive(self.release, self.manifest, self.review)


if __name__ == '__main__':
    unittest.main()
