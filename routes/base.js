const router = require('express').Router()

router.get('/', (req, res) => res.status(200).send('Reflection API Working'));

module.exports = router;